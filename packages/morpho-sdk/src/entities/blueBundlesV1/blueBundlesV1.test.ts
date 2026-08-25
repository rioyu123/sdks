import {
  getChainAddresses,
  MarketParams,
  registerCustomAddresses,
} from "@morpho-org/blue-sdk";
import { createMockClient, mockRead } from "@morpho-org/test/mock";
import { erc20Abi, getAddress, maxUint256 } from "viem";
import { expect, test } from "vitest";
import { morphoViemExtension } from "../../client/index.js";

const id = 31337938,
  chain = {
    id,
    name: "test",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: ["http://localhost"] } },
  } as const,
  b = getAddress("0x00000000000000000000000000000000000000b2"),
  u = getAddress("0x00000000000000000000000000000000000000A2"),
  m = new MarketParams({
    loanToken: getAddress("0x0000000000000000000000000000000000000031"),
    collateralToken: getAddress("0x0000000000000000000000000000000000000032"),
    oracle: getAddress("0x0000000000000000000000000000000000000033"),
    irm: getAddress("0x0000000000000000000000000000000000000034"),
    lltv: 860000000000000000n,
  });
registerCustomAddresses({
  addresses: {
    [id]: {
      ...getChainAddresses(1),
      bundles: {
        ...getChainAddresses(1).bundles,
        vaultExitBundlesV1: getChainAddresses(1).bundles!.vaultExitBundlesV1,
        blueBundlesV1: b,
      },
    },
  },
});
test("entity resolves approval and builds supply", async () => {
  const h = createMockClient(chain);
  mockRead(h, {
    address: m.loanToken,
    abi: erc20Abi,
    functionName: "allowance",
    result: 0n,
  });
  const out = h.client
    .extend(morphoViemExtension())
    .morpho.blueBundlesV1(id)
    .supply({ market: m, userAddress: u, assets: 1n, deadline: maxUint256 });
  expect((await out.getRequirements()).map((x) => x.action.type)).toEqual([
    "erc20Approval",
  ]);
  expect(out.buildTx().action.type).toBe("blueBundlesV1Supply");
});
