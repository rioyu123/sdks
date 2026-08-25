import {
  getChainAddresses,
  MarketParams,
  registerCustomAddresses,
} from "@morpho-org/blue-sdk";
import { decodeFunctionData, getAddress, maxUint256 } from "viem";
import { expect, test } from "vitest";
import { blueBundlesV1Abi } from "../../abis.js";
import {
  blueBundlesV1MigrateBorrowPosition,
  blueBundlesV1RepayAndWithdrawCollateral,
  blueBundlesV1Supply,
  blueBundlesV1SupplyCollateralAndBorrow,
  blueBundlesV1Withdraw,
} from "./blueBundlesV1.js";

const chainId = 31337937,
  b = getAddress("0x00000000000000000000000000000000000000b1"),
  u = getAddress("0x00000000000000000000000000000000000000a1"),
  loan = getAddress("0x0000000000000000000000000000000000000011");
const m = new MarketParams({
  loanToken: loan,
  collateralToken: getAddress("0x0000000000000000000000000000000000000012"),
  oracle: getAddress("0x0000000000000000000000000000000000000013"),
  irm: getAddress("0x0000000000000000000000000000000000000014"),
  lltv: 860000000000000000n,
});
registerCustomAddresses({
  addresses: {
    [chainId]: {
      ...getChainAddresses(1),
      bundles: {
        ...getChainAddresses(1).bundles,
        vaultExitBundlesV1: getChainAddresses(1).bundles!.vaultExitBundlesV1,
        blueBundlesV1: b,
      },
    },
  },
});
const d = (x: `0x${string}`) =>
  decodeFunctionData({ abi: blueBundlesV1Abi, data: x }).functionName;
test("encodes five BlueBundlesV1 entrypoints", () => {
  expect(
    d(
      blueBundlesV1Supply({
        chainId,
        market: m,
        assets: 1n,
        userAddress: u,
        deadline: maxUint256,
      }).data,
    ),
  ).toBe("blueBundlesV1Supply");
  expect(
    d(
      blueBundlesV1SupplyCollateralAndBorrow({
        chainId,
        market: m,
        collateralAssets: 1n,
        borrowAssets: 1n,
        maxLtv: m.lltv,
        userAddress: u,
        deadline: maxUint256,
      }).data,
    ),
  ).toBe("blueBundlesV1SupplyCollateralAndBorrow");
  expect(
    d(
      blueBundlesV1RepayAndWithdrawCollateral({
        chainId,
        market: m,
        repayAssets: 1n,
        repayShares: 0n,
        maxRepayAssets: 1n,
        collateralAssets: 1n,
        maxLtv: m.lltv,
        userAddress: u,
        deadline: maxUint256,
      }).data,
    ),
  ).toBe("blueBundlesV1RepayAndWithdrawCollateral");
  expect(
    d(
      blueBundlesV1Withdraw({
        chainId,
        market: m,
        withdrawAssets: 1n,
        withdrawShares: 0n,
        userAddress: u,
        deadline: maxUint256,
      }).data,
    ),
  ).toBe("blueBundlesV1Withdraw");
  const dest = new MarketParams({
    ...m,
    oracle: getAddress("0x0000000000000000000000000000000000000023"),
  });
  expect(
    d(
      blueBundlesV1MigrateBorrowPosition({
        chainId,
        sourceMarket: m,
        destinationMarket: dest,
        maxLtv: m.lltv,
        userAddress: u,
        deadline: maxUint256,
      }).data,
    ),
  ).toBe("blueBundlesV1MigrateBorrowPosition");
});
