using System;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Logos.Native
{
    [UnityEngine.Scripting.Preserve]
    public sealed class LogosCommerceBridge : MonoBehaviour
    {
#if UNITY_IOS && !UNITY_EDITOR
        [DllImport("__Internal")] private static extern void LogosIosWebCreate(string url, string receiver);
        [DllImport("__Internal")] private static extern void LogosIosWebEvaluate(string script);
        [DllImport("__Internal")] private static extern void LogosIosWebBack();
        [DllImport("__Internal")] private static extern void LogosIosWebDestroy();
        [DllImport("__Internal")] private static extern void LogosRequestPlanCatalog(string requestId);
        [DllImport("__Internal")] private static extern void LogosIosAppleSignIn(string nonce, string requestId, string receiver);
#endif
        [Serializable] public sealed class Settings { public string gameUrl; public bool commerceEnabled; }
        [Serializable] private sealed class Request { public bool expectTrial; public string id, method, productId, accountHash, accountId, transactionId, clientId, nonce; }
        [Serializable] private sealed class Purchase { public bool success; public string productId, purchaseToken, receipt, transactionId, error; }
        [Serializable] private sealed class ProductPrice { public string id, price; public bool trial; }
        [Serializable] private sealed class PendingTransaction { public string transactionId, productId; }
        [Serializable] private sealed class Reply { public string id, type = "logos-native-result", error, status, productId, purchaseToken, receipt, signedTransaction, transactionId, credential; public ProductPrice[] products; public PendingTransaction[] transactions; public bool success, purchaseEnabled, pending; }
        private Settings settings;
        private Request activePurchase;
#if UNITY_IOS && !UNITY_EDITOR
        private LogosIosPurchases iosPurchases;
        private Request checkingPlan;
        private float checkingSince;
#endif
        private void Awake() {
            // The Android WebView is composited over Unity's surface. Capping the
            // surface at 15 Hz also throttles the visible WebView on some devices.
            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = 60;
            var mainCamera = Camera.main;
            if (mainCamera != null) {
                mainCamera.clearFlags = CameraClearFlags.SolidColor;
                mainCamera.backgroundColor = Color.white;
            }
            RenderSettings.skybox = null;
            gameObject.name = "LogosNativeBridge";
            settings = JsonUtility.FromJson<Settings>(Resources.Load<TextAsset>("LogosNativeSettings").text);
#if UNITY_IOS && !UNITY_EDITOR
            iosPurchases = new LogosIosPurchases(ReportIosPurchase, () => Evaluate("window.dispatchEvent(new Event('logos-native-ready'))"));
#endif
        }
        public void OpenWeb() {
#if UNITY_ANDROID && !UNITY_EDITOR
            using (var web = new AndroidJavaClass("com.baragames.logos.nativebridge.LogosWebView")) web.CallStatic("create", settings.gameUrl, gameObject.name);
#elif UNITY_IOS && !UNITY_EDITOR
            LogosIosWebCreate(settings.gameUrl, gameObject.name);
#endif
        }
        public void OnWebReady(string ignored) {
            var bootstrap = "(function(){if(window.LogosNative)return;var pending=new Map();window.LogosNative={platform:'"+
#if UNITY_IOS && !UNITY_EDITOR
                "ios"+
#else
                "android"+
#endif
                "',plansVersion:2,request:function(method,args){var id=crypto.randomUUID();return new Promise(function(resolve,reject){var timeout=(method==='purchase'||method==='storeKitPurchase'||method==='googleSignIn'||method==='appleSignIn')?300000:30000;var timer=setTimeout(function(){pending.delete(id);reject(new Error('Native request timed out'));},timeout);pending.set(id,{resolve:resolve,reject:reject,timer:timer,method:method});var payload=JSON.stringify(Object.assign({},args||{},{id:id,method:method}));if(window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.logosNative)window.webkit.messageHandlers.logosNative.postMessage(payload);else prompt('LOGOS_NATIVE',payload);});}};window.addEventListener('logos-native-result',function(e){var r=e.detail,p=pending.get(r.id);if(!p)return;clearTimeout(p.timer);pending.delete(r.id);if(p.method==='storeKitProducts'&&r.products)r.prices=Object.fromEntries(r.products.map(function(x){return [x.id,x.price]}));r.success?p.resolve(r):p.reject(new Error(r.error||'Native request failed'));});window.dispatchEvent(new Event('logos-native-ready'));})();";
            Evaluate(bootstrap);
        }
        // Called on Unity's main thread by UnitySendMessage.
        public void OnNativeRequest(string payload) {
            Request request;
            try { request = JsonUtility.FromJson<Request>(payload); } catch { return; }
            if (request == null || string.IsNullOrEmpty(request.id) || request.id.Length > 80) return;
            if (request.method == "manageSubscriptions") {
#if UNITY_IOS && !UNITY_EDITOR
                Application.OpenURL("https://apps.apple.com/account/subscriptions");
#elif UNITY_ANDROID && !UNITY_EDITOR
                Application.OpenURL("https://play.google.com/store/account/subscriptions");
#endif
                Send(new Reply { id=request.id, success=true }); return;
            }
            if (request.method == "capabilities") { Send(new Reply { id=request.id, success=true, purchaseEnabled=settings.commerceEnabled
#if UNITY_IOS && !UNITY_EDITOR
                && iosPurchases != null && iosPurchases.Ready
#endif
                 }); return; }
            if (request.method == "planCatalog") {
                if (!settings.commerceEnabled) { Fail(request, "결제 설정을 확인해 주세요."); return; }
#if UNITY_IOS && !UNITY_EDITOR
                LogosRequestPlanCatalog(request.id);
#elif UNITY_ANDROID && !UNITY_EDITOR
                try { using (var billing = new AndroidJavaClass("com.baragames.logos.nativebridge.LogosGoogleBilling"))
                    billing.CallStatic("planCatalog", request.id, gameObject.name); }
                catch (Exception) { Fail(request, "Google Play 상품 정보를 확인하지 못했어요."); }
#else
                Fail(request,"스토어 앱에서 확인해 주세요.");
#endif
                return;
            }
            if (request.method == "products" || request.method == "storeKitProducts") {
#if UNITY_IOS && !UNITY_EDITOR
                if (!settings.commerceEnabled) { Fail(request, "결제 서버 설정이 아직 완료되지 않았어요."); return; }
                Send(new Reply { id=request.id, success=true, products=System.Linq.Enumerable.ToArray(System.Linq.Enumerable.Select(iosPurchases.Products, p=>new ProductPrice { id=p.id, price=p.price })) });
#else
                Fail(request,"iOS 상품 조회가 아니에요.");
#endif
                return;
            }
            if (request.method == "storeKitUnfinished") {
#if UNITY_IOS && !UNITY_EDITOR
                if (!Guid.TryParse(request.accountId, out _)) { Fail(request,"게임 계정 정보가 올바르지 않아요."); return; }
                Send(new Reply { id=request.id, success=true, transactions=System.Linq.Enumerable.ToArray(System.Linq.Enumerable.Select(iosPurchases.Pending, p=>new PendingTransaction { transactionId=p.id, productId=p.productId })) });
#else
                Fail(request,"iPhone 구매 복구가 아니에요.");
#endif
                return;
            }
            if (request.method == "pendingPurchases") {
#if UNITY_IOS && !UNITY_EDITOR
                foreach (var order in iosPurchases.Pending) ReportIosPurchase("", "pending", order.productId, order.id, order.signedTransaction);
#endif
                Send(new Reply { id=request.id, success=true }); return;
            }
            if (request.method == "confirmPurchase" || request.method == "storeKitFinish") {
#if UNITY_IOS && !UNITY_EDITOR
                if ((request.method != "storeKitFinish" || Guid.TryParse(request.accountId, out _)) && !string.IsNullOrEmpty(request.transactionId) && iosPurchases.Confirm(request.transactionId)) Send(new Reply { id=request.id, success=true });
                else Fail(request,"미완료 Apple 주문을 찾지 못했어요.");
#else
                Fail(request,"Apple 주문이 아니에요.");
#endif
                return;
            }
            if (request.method == "googleSignIn") {
#if UNITY_ANDROID && !UNITY_EDITOR
                if (string.IsNullOrEmpty(request.clientId) || string.IsNullOrEmpty(request.nonce) || request.clientId.Length > 256 || request.nonce.Length != 64) { Fail(request,"Google 로그인 요청이 잘못됐어요."); return; }
                try { using (var google=new AndroidJavaClass("com.baragames.logos.nativebridge.LogosGoogleSignIn")) google.CallStatic("signIn",request.id,request.clientId,request.nonce,gameObject.name); }
                catch (Exception) { Fail(request,"Google 로그인 화면을 열지 못했어요."); }
#else
                Fail(request,"Android 앱에서 로그인해 주세요.");
#endif
                return;
            }
            if (request.method == "appleSignIn") {
#if UNITY_IOS && !UNITY_EDITOR
                if (string.IsNullOrEmpty(request.nonce) || request.nonce.Length != 64) { Fail(request,"Apple 로그인 요청이 잘못됐어요."); return; }
                LogosIosAppleSignIn(request.nonce,request.id,gameObject.name);
#else
                Fail(request,"iPhone 앱에서 로그인해 주세요.");
#endif
                return;
            }
            if (request.method == "restoreSubscriptions") {
#if UNITY_IOS && !UNITY_EDITOR
                iosPurchases.Restore(ok=>Send(new Reply {id=request.id,success=ok,error=ok?null:"구매 복원을 확인하지 못했어요."}));
#else
                Fail(request,"iOS 전용 요청이에요.");
#endif
                return;
            }
            if (request.method == "storeKitPurchase") {
#if UNITY_IOS && !UNITY_EDITOR
                if (!settings.commerceEnabled) { Fail(request, "결제 서버 설정이 아직 완료되지 않았어요."); return; }
                if (request.productId == "grammar_monthly" || request.productId == "grammar_yearly") {
                    if (checkingPlan != null && Time.realtimeSinceStartup - checkingSince < 30f) {
                        Fail(request,"구독 정보를 확인하고 있어요."); return;
                    }
                    checkingPlan = request;
                    checkingSince = Time.realtimeSinceStartup;
                    LogosRequestPlanCatalog(request.id);
                    return;
                }
                if (!ValidProduct(request.productId) || !iosPurchases.BuyStoreKit(request.id,request.productId,request.accountId)) Fail(request,"App Store 상품을 준비하지 못했거나 구매가 진행 중이에요.");
#else
                Fail(request,"iPhone 구매가 아니에요.");
#endif
                return;
            }
            if (request.method == "purchase") { if (settings.commerceEnabled) Buy(request); else Fail(request, "결제 서버 설정이 아직 완료되지 않았어요."); return; }
            // Consumption is performed server-side after verified durable credit. No client confirm endpoint.
            Fail(request, "지원하지 않는 앱 요청이에요.");
        }
        private static bool ValidProduct(string product) => product == "diamonds_100" || product == "diamonds_300" || product == "diamonds_1000" || product == "diamonds_3000" || product == "grammar_monthly" || product == "grammar_yearly";
        private void Buy(Request request) {
            if (!ValidProduct(request.productId) || string.IsNullOrEmpty(request.accountHash) || request.accountHash.Length != 64 || activePurchase != null) { Fail(request, "상품이나 로그인 정보가 잘못됐거나 다른 결제가 진행 중이에요."); return; }
#if UNITY_ANDROID && !UNITY_EDITOR
            activePurchase=request;
            try { using(var billing=new AndroidJavaClass("com.baragames.logos.nativebridge.LogosGoogleBilling")) billing.CallStatic("purchase",request.productId,request.accountHash,request.expectTrial,gameObject.name,nameof(OnPurchaseResult)); }
            catch(Exception) { activePurchase=null; Fail(request,"Google Play 결제를 시작하지 못했어요."); }
#elif UNITY_IOS && !UNITY_EDITOR
            if (!iosPurchases.Buy(request.id,request.productId,request.accountHash)) Fail(request,"App Store 상품을 준비하지 못했거나 구매가 진행 중이에요.");
#else
            Fail(request,"Google Play에서 설치한 Android 앱에서 구매해 주세요.");
#endif
        }
#if UNITY_IOS && !UNITY_EDITOR
        private void ReportIosPurchase(string id, string status, string productId, string transactionId, string detail) {
            if (status == "pending") {
                var reply = new Reply { id=id, success=true, productId=productId, transactionId=transactionId, signedTransaction=detail };
                if (!string.IsNullOrEmpty(id)) Send(reply);
                else Evaluate("window.dispatchEvent(new CustomEvent('logos-native-pending-purchase',{detail:"+JsonUtility.ToJson(reply)+"}));");
            } else if (!string.IsNullOrEmpty(id) && status == "deferred") Send(new Reply { id=id, success=true, status="deferred", pending=true });
            else if (!string.IsNullOrEmpty(id)) Fail(new Request { id=id }, detail);
        }
#endif
        public void OnPurchaseResult(string json) {
            var request=activePurchase; activePurchase=null; if(request==null)return;
            Purchase purchase;
            try { purchase=JsonUtility.FromJson<Purchase>(json); } catch { Fail(request,"구매 결과를 확인하지 못했어요."); return; }
            if(purchase==null||!purchase.success||purchase.productId!=request.productId||string.IsNullOrEmpty(purchase.purchaseToken)) { Fail(request,purchase?.error??"구매가 완료되지 않았어요."); return; }
            Send(new Reply {id=request.id,success=true,productId=purchase.productId,purchaseToken=purchase.purchaseToken,receipt=purchase.receipt,transactionId=purchase.transactionId});
        }
        [UnityEngine.Scripting.Preserve]
        public void OnPlanCatalog(string json) {
            Reply result;
            try { result = JsonUtility.FromJson<Reply>(json); } catch { return; }
            if (result == null || string.IsNullOrEmpty(result.id)) return;
#if UNITY_IOS && !UNITY_EDITOR
            if (checkingPlan != null && checkingPlan.id == result.id) {
                var request = checkingPlan;
                checkingPlan = null;
                var row = result.products == null ? null : Array.Find(result.products, p => p.id == request.productId);
                if (!result.success || row == null || row.trial != request.expectTrial || Time.realtimeSinceStartup - checkingSince >= 30f)
                    Fail(request,"구독 혜택을 다시 확인해 주세요.");
                else if (!iosPurchases.BuyStoreKit(request.id,request.productId,request.accountId))
                    Fail(request,"구독 상품을 준비하지 못했거나 구매가 진행 중이에요.");
                return;
            }
#endif
            Send(result);
        }
        public void OnGoogleSignInResult(string json) {
            Reply result;
            try { result=JsonUtility.FromJson<Reply>(json); } catch { return; }
            if(result==null || string.IsNullOrEmpty(result.id) || result.id.Length>80)return;
            Send(result);
        }
        public void OnAppleSignInResult(string json) { OnGoogleSignInResult(json); }
        private void Fail(Request request,string message) => Send(new Reply{id=request.id,error=message});
        private void Send(Reply reply) { var json=JsonUtility.ToJson(reply); Evaluate("window.dispatchEvent(new CustomEvent('logos-native-result',{detail:"+json+"}));"); }
        private void Evaluate(string script) {
#if UNITY_ANDROID && !UNITY_EDITOR
            using(var web=new AndroidJavaClass("com.baragames.logos.nativebridge.LogosWebView")) web.CallStatic("evaluate",script);
#elif UNITY_IOS && !UNITY_EDITOR
            LogosIosWebEvaluate(script);
#endif
        }
        public void Back() {
#if UNITY_ANDROID && !UNITY_EDITOR
            using(var web=new AndroidJavaClass("com.baragames.logos.nativebridge.LogosWebView")) web.CallStatic("back");
#elif UNITY_IOS && !UNITY_EDITOR
            LogosIosWebBack();
#endif
        }
        private void OnApplicationPause(bool paused) {
#if UNITY_ANDROID && !UNITY_EDITOR
            using(var web=new AndroidJavaClass("com.baragames.logos.nativebridge.LogosWebView")) web.CallStatic("pause",paused);
#endif
        }
        private void OnDestroy() {
#if UNITY_IOS && !UNITY_EDITOR
            iosPurchases?.Dispose();
#endif
#if UNITY_ANDROID && !UNITY_EDITOR
            using(var web=new AndroidJavaClass("com.baragames.logos.nativebridge.LogosWebView")) web.CallStatic("destroy");
#elif UNITY_IOS && !UNITY_EDITOR
            LogosIosWebDestroy();
#endif
        }
    }
}
