#if UNITY_IOS && !UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.Purchasing;

namespace Logos.Native
{
    /// <summary>StoreKit 2 orders remain pending until the authenticated server confirms their grant.</summary>
    internal sealed class LogosIosPurchases : IDisposable
    {
        private readonly StoreController store;
        private readonly Dictionary<string, PendingOrder> pending = new Dictionary<string, PendingOrder>();
        private readonly Action<string, string, string, string, string> report;
        private readonly Action catalogReady;
        private string requestId;
        private string requestedProduct;
        private bool busy;
        private readonly Dictionary<string, string> restored = new Dictionary<string, string>();
        public bool Ready { get; private set; }
        public IEnumerable<(string id, string price)> Products => store.GetProducts().Where(p=>p.availableToPurchase).Select(p => (p.definition.id, p.metadata.localizedPriceString));
        public IEnumerable<(string id, string productId, string signedTransaction)> Pending =>
            pending.Select(pair => (pair.Key, ProductId(pair.Value), pair.Value.Info.Apple?.jwsRepresentation ?? "")).Concat(restored.Where(x=>!pending.ContainsKey(x.Key)).Select(x=>(x.Key,x.Value,"")));

        public LogosIosPurchases(Action<string, string, string, string, string> reportResult, Action onCatalogReady)
        {
            report = reportResult;
            catalogReady = onCatalogReady;
            store = UnityIAPServices.StoreController();
            store.OnStoreConnected += Connected;
            store.OnStoreDisconnected += Disconnected;
            store.OnProductsFetched += ProductsFetched;
            store.OnProductsFetchFailed += ProductsFailed;
            store.OnPurchasesFetched += PurchasesFetched;
            store.OnPurchasesFetchFailed += PurchasesFailed;
            store.OnPurchasePending += PurchasePending;
            store.OnPurchaseConfirmed += PurchaseConfirmed;
            store.OnPurchaseFailed += PurchaseFailed;
            store.OnPurchaseDeferred += PurchaseDeferred;
            _ = store.Connect();
        }

        private void Connected()
        {
            store.FetchProducts(new List<ProductDefinition> {
                new ProductDefinition("diamonds_100", ProductType.Consumable),
                new ProductDefinition("diamonds_300", ProductType.Consumable),
                new ProductDefinition("diamonds_1000", ProductType.Consumable),
                new ProductDefinition("diamonds_3000", ProductType.Consumable),
                new ProductDefinition("grammar_monthly", ProductType.Subscription),
                new ProductDefinition("grammar_yearly", ProductType.Subscription)
            });
        }
        private void Disconnected(StoreConnectionFailureDescription failure)
        {
            Ready = false;
            report(requestId, "error", requestedProduct, "", "App Store 연결이 끊겼어요.");
            busy = false;
        }
        private void ProductsFetched(List<Product> products)
        {
            Ready = products.Any(product => product.availableToPurchase);
            foreach (var product in products)
                Debug.Log($"LOGOS_IOS_PRODUCT: {product.definition.id} available={product.availableToPurchase} price={product.metadata.localizedPriceString}");
            catalogReady();
            store.FetchPurchases();
        }
        private void ProductsFailed(ProductFetchFailed failure) { Ready = false; Debug.LogWarning("LOGOS_IOS_PRODUCTS_FAILED: " + failure.FailureReason); }
        private void PurchasesFetched(Orders orders)
        {
            restored.Clear();
            foreach (var order in orders.ConfirmedOrders)
                if (ProductId(order) == "grammar_monthly" || ProductId(order) == "grammar_yearly")
                    if (!string.IsNullOrEmpty(order.Info.TransactionID)) restored[order.Info.TransactionID] = ProductId(order);
            foreach (var order in orders.PendingOrders) PurchasePending(order);
        }
        private void PurchasesFailed(PurchasesFetchFailureDescription failure) { Debug.LogWarning("LOGOS_IOS_PURCHASES_FAILED: " + failure.Message); }
        private static string ProductId(Order order) => order.CartOrdered.Items()?.FirstOrDefault()?.Product?.definition?.id ?? "";
        private void PurchasePending(PendingOrder order)
        {
            var id = order.Info.TransactionID;
            var product = ProductId(order);
            var signed = order.Info.Apple?.jwsRepresentation;
            if (string.IsNullOrEmpty(id) || string.IsNullOrEmpty(signed) || string.IsNullOrEmpty(product)) {
                report(requestId, "error", product, "", "Apple 구매 증명을 확인하지 못했어요. 주문은 보류하고 다시 조회합니다.");
                busy = false;
                return;
            }
            pending[id] = order;
            report(product == requestedProduct ? requestId : "", "pending", product, id, signed);
            busy = false;
            requestId = null;
            requestedProduct = null;
        }
        private void PurchaseConfirmed(Order order) { pending.Remove(order.Info.TransactionID); Debug.Log("LOGOS_IOS_PURCHASE_CONFIRMED: " + ProductId(order)); }
        private void PurchaseFailed(FailedOrder order)
        {
            var message = order.FailureReason == PurchaseFailureReason.UserCancelled ? "결제를 취소했어요." :
                order.FailureReason == PurchaseFailureReason.PaymentDeclined ? "App Store에서 결제가 거절됐어요." : "App Store 결제가 실패했어요. 다시 시도해 주세요.";
            report(requestId, "error", requestedProduct, "", message);
            busy = false; requestId = null; requestedProduct = null;
        }
        private void PurchaseDeferred(DeferredOrder order)
        {
            report(requestId, "deferred", requestedProduct, "", "구매 승인을 기다리고 있어요.");
            busy = false; requestId = null; requestedProduct = null;
        }
        public bool Buy(string id, string productId, string accountHash)
        {
            if (!Ready || busy || string.IsNullOrEmpty(id) || accountHash?.Length != 64) return false;
            var product = store.GetProductById(productId);
            if (product == null || !product.availableToPurchase) return false;
            if (!Guid.TryParseExact(accountHash.Substring(0, 32), "N", out var accountToken)) return false;
            store.AppleStoreExtendedService?.SetAppAccountToken(accountToken);
            requestId = id; requestedProduct = productId; busy = true;
            store.PurchaseProduct(product);
            return true;
        }
        public bool BuyStoreKit(string id, string productId, string accountId)
        {
            if (!Guid.TryParse(accountId, out var accountToken) || !Ready || busy || string.IsNullOrEmpty(id)) return false;
            var product = store.GetProductById(productId);
            if (product == null || !product.availableToPurchase) return false;
            store.AppleStoreExtendedService?.SetAppAccountToken(accountToken);
            requestId = id; requestedProduct = productId; busy = true;
            store.PurchaseProduct(product);
            return true;
        }
        public void Restore(Action<bool> done)
        {
            store.RestoreTransactions((ok, _) => { if (ok) store.FetchPurchases(); done(ok); });
        }
        public bool Confirm(string transactionId)
        {
            if (!pending.TryGetValue(transactionId, out var order)) return restored.Remove(transactionId);
            store.ConfirmPurchase(order);
            return true;
        }
        public void Dispose()
        {
            store.OnStoreConnected -= Connected;
            store.OnStoreDisconnected -= Disconnected;
            store.OnProductsFetched -= ProductsFetched;
            store.OnProductsFetchFailed -= ProductsFailed;
            store.OnPurchasesFetched -= PurchasesFetched;
            store.OnPurchasesFetchFailed -= PurchasesFailed;
            store.OnPurchasePending -= PurchasePending;
            store.OnPurchaseConfirmed -= PurchaseConfirmed;
            store.OnPurchaseFailed -= PurchaseFailed;
            store.OnPurchaseDeferred -= PurchaseDeferred;
        }
    }
}
#endif
