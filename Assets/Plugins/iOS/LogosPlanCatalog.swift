import Foundation
import StoreKit

// Query the storefront on each visit. Eligibility is per subscription group and Apple ID.
private struct LogosPlanPrice: Encodable {
    let id: String
    let price: String
    let trial: Bool
}
private struct LogosPlanResult: Encodable {
    let id: String
    let products: [LogosPlanPrice]
    let success: Bool
    let error: String?
}
@_cdecl("LogosIosPlanCatalog")
public func logosIosPlanCatalog(_ requestId: UnsafePointer<CChar>,
    _ reply: @escaping @convention(c) (UnsafePointer<CChar>) -> Void) {
    let id = String(cString: requestId)
    Task { @MainActor in
        var rows: [LogosPlanPrice] = []
        var failure: String?
        do {
            let products = try await Product.products(for: ["grammar_monthly", "grammar_yearly"])
            for product in products {
                guard let sub = product.subscription, sub.subscriptionGroupID == "22765464" else { continue }
                let period = sub.subscriptionPeriod
                guard period.value == 1, period.unit == (product.id == "grammar_monthly" ? .month : .year) else { continue }
                var trial = false
                if let offer = sub.introductoryOffer, await sub.isEligibleForIntroOffer {
                    guard offer.paymentMode == .freeTrial, offer.periodCount == 1,
                          (offer.period.unit == .week && offer.period.value == 1)
                          || (offer.period.unit == .day && offer.period.value == 7) else { continue }
                    trial = true
                }
                rows.append(LogosPlanPrice(id: product.id, price: product.displayPrice, trial: trial))
            }
        } catch {
            failure = "App Store 상품을 조회할 수 없어요."
        }
        let result = LogosPlanResult(id: id, products: rows, success: failure == nil, error: failure)
        if let data = try? JSONEncoder().encode(result) {
            String(decoding: data, as: UTF8.self).withCString(reply)
        }
    }
}
