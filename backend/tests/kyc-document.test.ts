import { maskKycDocumentNumber, protectKycDocumentNumber } from "../src/utils/kyc-document";

describe("kyc document protection", () => {
  it("stores a protected value without leaving the raw number in plain text", () => {
    const rawValue = "1234 5678 9012";
    const protectedValue = protectKycDocumentNumber(rawValue);

    expect(protectedValue).toContain("kyc_hash_v1:");
    expect(protectedValue).not.toContain("123456789012");
    expect(maskKycDocumentNumber(protectedValue)).toBe("********9012");
  });

  it("normalizes whitespace and casing before protection", () => {
    const valueA = protectKycDocumentNumber("abcd 1234 f");
    const valueB = protectKycDocumentNumber("ABCD1234F");

    expect(valueA).toBe(valueB);
    expect(maskKycDocumentNumber(valueA)).toBe("*****234F");
  });

  it("still masks legacy plaintext values safely", () => {
    expect(maskKycDocumentNumber("ABCDE1234F")).toBe("******234F");
  });
});
