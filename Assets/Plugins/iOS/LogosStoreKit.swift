import Foundation
import StoreKit

@objc(LogosStoreKit)
@MainActor
public final class LogosStoreKit: NSObject {
    private static let products: Set<String> = [
        "diamonds_100", "diamonds_300", "diamonds_1000", "diamonds_3000",
        "membership_naro", "membership_dudu", "membership_corish"
    ]
    private var purchasing = false

    public override init() { super.init() }

    @objc(handle:args:reply:)
    public func handle(_ method: String, args: NSDictionary, reply: @escaping (NSDictionary) -> Void) {
        Task { @MainActor in
            do { reply(try await perform(method, args: args)) }
            catch { reply(["error": error.localizedDescription]) }
        }
    }

    private func perform(_ method: String, args: NSDictionary) async throws -> NSDictionary {
        if method == "storeKitProducts" {
            let products = try await Product.products(for: Self.products)
            let prices = Dictionary(uniqueKeysWithValues: products.filter { $0.type == .consumable }.map { ($0.id, $0.displayPrice) })
            return ["prices": prices]
        }
        guard let value = args["accountId"] as? String, let accountId = UUID(uuidString: value) else {
            throw failure("게임 계정으로 로그인해 주세요.")
        }
        if method == "storeKitUnfinished" {
            var transactions: [[String: String]] = []
            for await result in Transaction.unfinished {
                if case .verified(let transaction) = result, belongs(transaction, to: accountId) {
                    transactions.append(["transactionId": String(transaction.id), "productId": transaction.productID])
                }
            }
            return ["transactions": transactions]
        }
        if method == "storeKitFinish", let value = args["transactionId"] as? String, let id = UInt64(value) {
            for await result in Transaction.unfinished {
                if case .verified(let transaction) = result, transaction.id == id, belongs(transaction, to: accountId) {
                    await transaction.finish()
                    break
                }
            }
            return [:]
        }
        guard method == "storeKitPurchase", let id = args["productId"] as? String, Self.products.contains(id) else {
            throw failure("올바른 App Store 상품을 선택해 주세요.")
        }
        guard !purchasing else { throw failure("구매가 이미 진행 중이에요.") }
        purchasing = true
        defer { purchasing = false }
        for await result in Transaction.unfinished {
            if case .verified(let transaction) = result, transaction.productID == id, belongs(transaction, to: accountId) {
                return ["transactionId": String(transaction.id)]
            }
        }
        guard let product = try await Product.products(for: [id]).first, product.type == .consumable else {
            throw failure("App Store에서 상품을 찾을 수 없어요.")
        }
        switch try await product.purchase(options: [.appAccountToken(accountId)]) {
        case .success(.verified(let transaction)):
            guard belongs(transaction, to: accountId) else { throw failure("구매 계정이 일치하지 않아요.") }
            return ["transactionId": String(transaction.id)]
        case .success(.unverified):
            throw failure("Apple 거래를 검증할 수 없어요. 구매 복구를 다시 시도해 주세요.")
        case .pending:
            return ["pending": true]
        case .userCancelled:
            throw failure("구매를 취소했어요.")
        @unknown default:
            throw failure("구매 상태를 확인할 수 없어요.")
        }
    }

    private func belongs(_ transaction: Transaction, to accountId: UUID) -> Bool {
        transaction.appAccountToken == accountId && Self.products.contains(transaction.productID)
            && transaction.productType == .consumable && transaction.revocationDate == nil
    }

    private func failure(_ message: String) -> NSError {
        NSError(domain: "LogosStoreKit", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
    }
}
