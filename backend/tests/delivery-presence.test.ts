import { getDeliveryOnlineStatus } from "../src/utils/delivery-presence";

describe("delivery presence", () => {
  it("returns offline when the agent has not enabled online mode", () => {
    expect(getDeliveryOnlineStatus(false, new Date())).toBe("OFFLINE");
  });

  it("returns online when online mode is enabled and the heartbeat is fresh", () => {
    const freshHeartbeat = new Date(Date.now() - 5 * 60 * 1000);

    expect(getDeliveryOnlineStatus(true, freshHeartbeat)).toBe("ONLINE");
  });

  it("returns offline when the heartbeat is stale", () => {
    const staleHeartbeat = new Date(Date.now() - 31 * 60 * 1000);

    expect(getDeliveryOnlineStatus(true, staleHeartbeat)).toBe("OFFLINE");
  });
});
