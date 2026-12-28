package com.baragames.logos.nativebridge;

import android.app.Activity;
import android.util.Log;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.unity3d.player.UnityPlayer;

import org.json.JSONObject;
import org.json.JSONArray;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Android-only purchase bridge for the WebView shell.
 *
 * Unity IAP's Android ProductDetails cache can lose its JNI reference under
 * Unity 6 IL2CPP before launchBillingFlow.  This bridge uses the same Google
 * Play Billing SDK directly, returns a Unity-compatible receipt to the web
 * layer, and consumes the order only after server-side receipt verification.
 */
public final class LogosGoogleBilling implements PurchasesUpdatedListener {
    private static final String TAG = "LogosBilling";
    private static LogosGoogleBilling instance;
    private static BillingClient billingClient;
    private static String unityObject;
    private static String unityMethod;
    private static String pendingProductId;
    private static String pendingAccountHash;
    private static final Map<String, String> purchaseTokens = new HashMap<>();

    private LogosGoogleBilling() { }
    private static boolean isPlan(String id) { return "grammar_monthly".equals(id) || "grammar_yearly".equals(id); }

    private static ProductDetails.SubscriptionOfferDetails planOffer(ProductDetails detail) {
        List<ProductDetails.SubscriptionOfferDetails> plans = detail.getSubscriptionOfferDetails();
        if (plans == null || !isPlan(detail.getProductId())) return null;
        String period = "grammar_monthly".equals(detail.getProductId()) ? "P1M" : "P1Y";
        ProductDetails.SubscriptionOfferDetails standard = null;
        for (ProductDetails.SubscriptionOfferDetails plan : plans) {
            if (!"standard".equals(plan.getBasePlanId())) continue;
            boolean trial = "first-week".equals(plan.getOfferId());
            if (!trial && plan.getOfferId() != null) continue;
            List<ProductDetails.PricingPhase> phases = plan.getPricingPhases().getPricingPhaseList();
            if (phases.size() != (trial ? 2 : 1)) continue;
            ProductDetails.PricingPhase paid = phases.get(phases.size() - 1);
            if (!period.equals(paid.getBillingPeriod()) || paid.getPriceAmountMicros() <= 0
                || paid.getRecurrenceMode() != ProductDetails.RecurrenceMode.INFINITE_RECURRING) continue;
            if (!trial) { standard = plan; continue; }
            ProductDetails.PricingPhase first = phases.get(0);
            if (first.getPriceAmountMicros() == 0 && first.getBillingCycleCount() == 1
                && ("P1W".equals(first.getBillingPeriod()) || "P7D".equals(first.getBillingPeriod()))) return plan;
        }
        return standard;
    }

    // A catalog query has no authority to start a purchase or change the active order.
    public static void planCatalog(final String id, final String receiver) {
        final Activity activity = UnityPlayer.currentActivity;
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            final BillingClient client = BillingClient.newBuilder(activity)
                .setListener((result,purchases) -> {})
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build();
            final java.util.concurrent.atomic.AtomicBoolean done = new java.util.concurrent.atomic.AtomicBoolean();
            client.startConnection(new BillingClientStateListener() {
                private void finish(List<ProductDetails> details) {
                    if (!done.compareAndSet(false, true)) return;
                    try {
                        JSONArray products = new JSONArray();
                        if (details != null) for (ProductDetails detail : details) {
                            ProductDetails.SubscriptionOfferDetails plan = planOffer(detail);
                            if (plan == null) continue;
                            List<ProductDetails.PricingPhase> phases = plan.getPricingPhases().getPricingPhaseList();
                            products.put(new JSONObject().put("id", detail.getProductId())
                                .put("trial", plan.getOfferId() != null)
                                .put("price", phases.get(phases.size()-1).getFormattedPrice()));
                        }
                        JSONObject reply = new JSONObject().put("id",id).put("products",products).put("success",details!=null);
                        if (details == null) reply.put("error","Google Play 상품을 조회할 수 없어요.");
                        emit(receiver,"OnPlanCatalog",reply.toString());
                    } catch (Exception e) { Log.w(TAG,"Invalid plan catalog"); }
                    finally { client.endConnection(); }
                }
                @Override public void onBillingSetupFinished(BillingResult result) {
                    if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) { finish(null); return; }
                    java.util.ArrayList<QueryProductDetailsParams.Product> ids = new java.util.ArrayList<>();
                    for (String product : new String[]{"grammar_monthly","grammar_yearly"})
                        ids.add(QueryProductDetailsParams.Product.newBuilder().setProductId(product)
                            .setProductType(BillingClient.ProductType.SUBS).build());
                    client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(ids).build(),
                        (status,query) -> finish(status.getResponseCode()==BillingClient.BillingResponseCode.OK
                            ? query.getProductDetailsList() : null));
                }
                @Override public void onBillingServiceDisconnected() { finish(null); }
            });
        });
    }

    public static void purchase(final String productId, final String accountHash, final boolean expectTrial, final String callbackObject, final String callbackMethod) {
        final Activity activity = UnityPlayer.currentActivity;
        if (activity == null) {
            emitFailure(callbackObject, callbackMethod, productId, "현재 화면을 찾지 못했어요.");
            return;
        }
        if (productId == null || !java.util.Arrays.asList("diamonds_100", "diamonds_300", "diamonds_1000", "diamonds_3000", "grammar_monthly", "grammar_yearly").contains(productId)) {
            emitFailure(callbackObject, callbackMethod, productId, "상품 ID가 비어있어요.");
            return;
        }
        if (accountHash == null || !accountHash.matches("[0-9a-f]{64}")) {
            emitFailure(callbackObject, callbackMethod, productId, "로그인 정보를 확인하지 못했어요.");
            return;
        }

        activity.runOnUiThread(() -> startPurchase(activity, productId, accountHash, expectTrial, callbackObject, callbackMethod));
    }

    public static void confirm(final String productId) {
        if (billingClient == null || productId == null || isPlan(productId)) {
            return;
        }
        final String token = purchaseTokens.get(productId);
        if (token == null || token.isEmpty()) {
            Log.w(TAG, "confirm skipped; no purchase token for " + productId);
            return;
        }

        final ConsumeParams params = ConsumeParams.newBuilder().setPurchaseToken(token).build();
        billingClient.consumeAsync(params, (result, ignored) -> {
            Log.i(TAG, "consume result product=" + productId + " code=" + result.getResponseCode() + " message=" + result.getDebugMessage());
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                purchaseTokens.remove(productId);
            }
        });
    }

    private static void startPurchase(final Activity activity, final String productId, final String accountHash, final boolean expectTrial, final String callbackObject, final String callbackMethod) {
        if (pendingProductId != null) {
            emitFailure(callbackObject, callbackMethod, productId, "다른 결제가 진행 중이에요.");
            return;
        }

        instance = new LogosGoogleBilling();
        unityObject = callbackObject;
        unityMethod = callbackMethod;
        pendingProductId = productId;
        pendingAccountHash = accountHash;
        billingClient = BillingClient.newBuilder(activity)
            .setListener(instance)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build();

        Log.i(TAG, "connecting Google Play Billing for " + productId);
        billingClient.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult result) {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    failActive("Google Play 연결 실패: " + result.getDebugMessage());
                    return;
                }
                recoverOrLaunch(activity, productId, expectTrial);
            }

            @Override public void onBillingServiceDisconnected() {
                Log.w(TAG, "Google Play Billing disconnected");
            }
        });
    }

    // A purchase is consumed only after the Worker validates its receipt. If
    // validation is temporarily unavailable, recover the already-owned order
    // on the next tap instead of showing ITEM_ALREADY_OWNED and stranding it.
    private static void recoverOrLaunch(final Activity activity, final String productId, final boolean expectTrial) {
        final QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
            .setProductType(isPlan(productId) ? BillingClient.ProductType.SUBS : BillingClient.ProductType.INAPP)
            .build();
        billingClient.queryPurchasesAsync(params, (result, purchases) -> {
            if (isPlan(productId) && (result.getResponseCode()!=BillingClient.BillingResponseCode.OK || purchases==null)) {
                failActive("기존 구독을 확인할 수 없어요. 다시 시도해 주세요.");
                return;
            }
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
                for (Purchase purchase : purchases) {
                    if (isPlan(productId)) {
                        for (String owned : purchase.getProducts()) if (isPlan(owned) && !owned.equals(productId)) {
                            failActive("이미 다른 기간의 구독이 있어요. 해당 플랜에서 먼저 복원해 주세요.");
                            return;
                        }
                        if (purchase.getProducts().contains(productId) && purchase.getPurchaseState()==Purchase.PurchaseState.PENDING) {
                            failActive("이 구독은 승인 대기 중이에요.");
                            return;
                        }
                    }
                    if (purchase.getProducts().contains(productId)
                        && purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        Log.i(TAG, "recovering unconsumed purchase for " + productId);
                        emitPurchasedPurchase(purchase);
                        return;
                    }
                }
            }
            queryAndLaunch(activity, productId, expectTrial);
        });
    }

    private static void queryAndLaunch(final Activity activity, final String productId, final boolean expectTrial) {
        final QueryProductDetailsParams.Product product = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(productId)
            .setProductType(isPlan(productId) ? BillingClient.ProductType.SUBS : BillingClient.ProductType.INAPP)
            .build();
        final QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(product))
            .build();

        billingClient.queryProductDetailsAsync(params, (result, queryResult) -> {
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                failActive("상품 정보를 불러오지 못했어요: " + result.getDebugMessage());
                return;
            }
            final List<ProductDetails> details = queryResult.getProductDetailsList();
            if (details == null || details.isEmpty()) {
                failActive("Play 스토어에서 상품을 찾지 못했어요.");
                return;
            }

            final ProductDetails detail = details.get(0);
            String offerToken = null;
            if (isPlan(productId)) {
                ProductDetails.SubscriptionOfferDetails offer = planOffer(detail);
                if (offer == null || (offer.getOfferId()!=null) != expectTrial || !productId.equals(detail.getProductId())) {
                    failActive("구독 혜택이 변경됐어요. 플랜 화면에서 다시 확인해 주세요.");
                    return;
                }
                offerToken = offer.getOfferToken();
            } else {
                List<ProductDetails.OneTimePurchaseOfferDetails> offers = detail.getOneTimePurchaseOfferDetailsList();
                if (offers != null) for (ProductDetails.OneTimePurchaseOfferDetails offer : offers) {
                    if ("standard".equals(offer.getPurchaseOptionId()) && offer.getRentalDetails() == null
                            && (offer.getOfferId() == null || offer.getOfferId().isEmpty())) {
                        offerToken = offer.getOfferToken();
                        break;
                    }
                }
            }
            if (offerToken == null || offerToken.isEmpty()) {
                failActive("현재 계정에서 구매할 수 있는 상품 옵션이 없어요.");
                return;
            }
            final BillingFlowParams.ProductDetailsParams productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
                .setProductDetails(detail)
                .setOfferToken(offerToken)
                .build();
            final BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(productParams))
                .setObfuscatedAccountId(pendingAccountHash)
                .build();

            activity.runOnUiThread(() -> {
                final BillingResult launch = billingClient.launchBillingFlow(activity, flowParams);
                Log.i(TAG, "launchBillingFlow product=" + productId + " code=" + launch.getResponseCode() + " message=" + launch.getDebugMessage());
                if (launch.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    failActive("결제 창을 열지 못했어요: " + launch.getDebugMessage());
                }
            });
        });
    }

    @Override public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || purchases == null || purchases.isEmpty()) {
            failActive(result.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED
                ? "결제가 취소됐어요."
                : "결제에 실패했어요: " + result.getDebugMessage());
            return;
        }

        for (Purchase purchase : purchases) {
            if (pendingProductId == null || !purchase.getProducts().contains(pendingProductId)) {
                continue;
            }
            if (purchase.getPurchaseState() != Purchase.PurchaseState.PURCHASED) {
                failActive("결제가 승인 대기 상태예요.");
                return;
            }
            emitPurchasedPurchase(purchase);
            return;
        }

        failActive("요청한 상품의 결제 결과를 찾지 못했어요.");
    }

    private static void emitPurchasedPurchase(final Purchase purchase) {
        final String productId = pendingProductId;
        if (productId == null) {
            return;
        }
        if (!isPlan(productId)) purchaseTokens.put(productId, purchase.getPurchaseToken());
        try {
            final JSONObject receiptPayload = new JSONObject();
            receiptPayload.put("json", purchase.getOriginalJson());
            receiptPayload.put("signature", purchase.getSignature());
            final JSONObject receipt = new JSONObject();
            receipt.put("Store", "GooglePlay");
            receipt.put("TransactionID", purchase.getOrderId());
            receipt.put("Payload", receiptPayload.toString());

            final JSONObject response = new JSONObject();
            response.put("success", true);
            response.put("productId", productId);
            response.put("receipt", receipt.toString());
            response.put("purchaseToken", purchase.getPurchaseToken());
            response.put("transactionId", purchase.getOrderId());
            response.put("message", "결제가 완료됐어요.");
            response.put("platform", "ANDROID");
            response.put("store", "GOOGLE_PLAY");
            emit(response.toString());
            Log.i(TAG, "purchase received product=" + productId + " order=" + purchase.getOrderId());
            pendingProductId = null;
        } catch (Exception error) {
            failActive("영수증을 만들지 못했어요: " + error.getMessage());
        }
    }

    private static void failActive(final String message) {
        final String productId = pendingProductId;
        pendingProductId = null;
        emitFailure(unityObject, unityMethod, productId, message);
    }

    private static void emitFailure(final String callbackObject, final String callbackMethod, final String productId, final String message) {
        try {
            final JSONObject response = new JSONObject();
            response.put("success", false);
            response.put("productId", productId == null ? "" : productId);
            response.put("error", message == null ? "결제를 완료하지 못했어요." : message);
            emit(callbackObject, callbackMethod, response.toString());
        } catch (Exception ignored) { }
    }

    private static void emit(final String payload) {
        emit(unityObject, unityMethod, payload);
    }

    private static void emit(final String callbackObject, final String callbackMethod, final String payload) {
        if (callbackObject == null || callbackMethod == null) {
            Log.e(TAG, "Unity callback target missing: " + payload);
            return;
        }
        UnityPlayer.UnitySendMessage(callbackObject, callbackMethod, payload);
    }
}
