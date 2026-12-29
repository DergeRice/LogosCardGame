import StoreKit
import StoreKitTest
import XCTest

private var answer: ((String) -> Void)?
private func reply(_ p: UnsafePointer<CChar>) { answer?(String(cString: p)) }
final class CatalogTests: XCTestCase {
  // StoreKit updates transaction history and offer eligibility asynchronously.
  @MainActor func entitlement(_ id: String, matching predicate: (Transaction?) -> Bool) async throws
    -> Transaction?
  {
    for _ in 0..<40 {
      let value = try await Transaction.currentEntitlement(for: id)?.payloadValue
      if predicate(value) { return value }
      try await Task.sleep(nanoseconds: 250_000_000)
    }
    XCTFail("Timed out waiting for entitlement: " + id)
    return nil
  }
  @MainActor func waitForEligibility(_ expected: Bool) async throws {
    for _ in 0..<40 {
      if await Product.SubscriptionInfo.isEligibleForIntroOffer(for: "22765464") == expected {
        return
      }
      try await Task.sleep(nanoseconds: 250_000_000)
    }
    XCTFail("The subscription group's eligibility did not refresh")
  }
  @MainActor func catalog(_ trial: Bool) async throws {
    let data = await withCheckedContinuation { (c: CheckedContinuation<String, Never>) in
      answer = { c.resume(returning: $0) }
      "test".withCString { logosIosPlanCatalog($0, reply) }
    }
    answer = nil
    print("STOREKIT", data)
    let result = try XCTUnwrap(
      JSONSerialization.jsonObject(with: Data(data.utf8)) as? [String: Any])
    let rows = try XCTUnwrap(result["products"] as? [[String: Any]])
    XCTAssertEqual(result["success"] as? Bool, true)
    XCTAssertEqual(result["id"] as? String, "test")
    XCTAssertEqual(
      Set(rows.compactMap { $0["id"] as? String }), ["grammar_monthly", "grammar_yearly"])
    XCTAssertEqual(rows.count, 2)
    for row in rows {
      let price = try XCTUnwrap(row["price"] as? String)
      XCTAssertEqual(
        price.filter(\.isNumber), row["id"] as? String == "grammar_monthly" ? "5900" : "59000")
    }
    for row in rows { XCTAssertEqual(row["trial"] as? Bool, trial) }
  }
  @MainActor func testPlans() async throws {
    let url = try XCTUnwrap(
      Bundle(for: Self.self).url(forResource: "Plans", withExtension: "storekit"))
    let s = try SKTestSession(contentsOf: url)
    s.resetToDefaultState()
    s.disableDialogs = true
    s.storefront = "KOR"
    s.locale = Locale(identifier: "ko_KR")
    defer { s.clearTransactions() }
    for id in ["grammar_monthly", "grammar_yearly"] {
      s.clearTransactions()
      try await waitForEligibility(true)
      try await catalog(true)
      let products = try await Product.products(for: [id])
      let p = try XCTUnwrap(products.first)
      XCTAssertEqual(p.price, id == "grammar_monthly" ? 5900 : 59000)
      XCTAssertEqual(p.priceFormatStyle.currencyCode, "KRW")
      let uuid = UUID()
      let tx = try await s.buyProduct(identifier: id, options: [.appAccountToken(uuid)])
      XCTAssertEqual(tx.environment, .xcode)
      XCTAssertEqual(tx.appAccountToken, uuid)
      XCTAssertEqual(tx.offerType, .introductory)
      XCTAssertEqual(
        try XCTUnwrap(tx.expirationDate).timeIntervalSince(tx.purchaseDate), 604800, accuracy: 2)
      await tx.finish()
      let initial = try await entitlement(id) { $0?.id == tx.id }
      XCTAssertEqual(try XCTUnwrap(initial).id, tx.id)
      try await waitForEligibility(false)
      try await catalog(false)
      try s.forceRenewalOfSubscription(productIdentifier: id)
      let active = try await entitlement(id) { $0 != nil && $0?.id != tx.id }
      let renewed = try XCTUnwrap(active)
      XCTAssertEqual(renewed.originalID, tx.originalID)
      XCTAssertNotEqual(renewed.id, tx.id)
      XCTAssertNil(renewed.offerType)
      XCTAssertEqual(renewed.appAccountToken, uuid)
      XCTAssertEqual(renewed.productID, id)
      XCTAssertGreaterThan(try XCTUnwrap(renewed.expirationDate), try XCTUnwrap(tx.expirationDate))
      try s.expireSubscription(productIdentifier: id)
      let expired = try await entitlement(id) { $0 == nil }
      XCTAssertNil(expired)
      try await catalog(false)
      // A change of billing period in this group must not restart the trial.
      let second = try await s.buyProduct(
        identifier: id == "grammar_monthly" ? "grammar_yearly" : "grammar_monthly",
        options: [.appAccountToken(uuid)])
      XCTAssertNil(second.offerType)
      await second.finish()
      print("STOREKIT", id, "trial, renewal, expiration and switch checked")
    }
  }
}
