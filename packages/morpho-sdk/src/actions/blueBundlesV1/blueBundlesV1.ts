import { MarketParams } from "@morpho-org/blue-sdk";
import { deepFreeze, getChainAddress } from "@morpho-org/morpho-ts";
import {
  encodeFunctionData,
  type Hex,
  isAddressEqual,
  zeroAddress,
  zeroHash,
} from "viem";
import { blueBundlesV1Abi } from "../../abis.js";
import { addTransactionMetadata } from "../../helpers/index.js";
import {
  type BlueBundlesV1MigrateBorrowPositionAction,
  type BlueBundlesV1RepayAndWithdrawCollateralAction,
  type BlueBundlesV1SupplyAction,
  type BlueBundlesV1SupplyCollateralAndBorrowAction,
  type BlueBundlesV1WithdrawAction,
  type Metadata,
  NonPositiveInputError,
  RefinanceSameMarketError,
  RefinanceTokenMismatchError,
  type Transaction,
  type VaultV2BlueReallocation,
} from "../../types/index.js";
export enum BlueBundlesPermitKind {
  None = 0,
  ERC2612 = 1,
  Permit2 = 2,
}
export type BlueBundlesTokenPermit = { kind: BlueBundlesPermitKind; data: Hex };
export interface BlueBundlesSignedAuthorization {
  signature: { v: bigint; r: Hex; s: Hex };
  nonce: bigint;
  deadline: bigint;
}
export const emptyBlueBundlesAuthorization: BlueBundlesSignedAuthorization = {
  signature: { v: 0n, r: zeroHash, s: zeroHash },
  nonce: 0n,
  deadline: 0n,
};
const emptyPermit = { kind: 0, data: "0x" } as const;
const alloc = (xs: readonly VaultV2BlueReallocation[], target: MarketParams) =>
  xs.map((x) => ({
    vault: x.vault,
    adapter: x.to.adapter,
    marketParams: target,
    fromIdle: x.from.type === "idle",
    sourceAdapter: x.from.type === "market" ? x.from.adapter : zeroAddress,
    sourceMarketParams:
      x.from.type === "market"
        ? x.from.marketParams
        : MarketParams.idle(target.loanToken),
    assets: x.assets,
    penalty: x.penalty,
  }));
type C = {
  chainId: number;
  userAddress: `0x${string}`;
  referralFeePct?: bigint;
  referralFeeRecipient?: `0x${string}`;
  deadline: bigint;
  metadata?: Metadata;
};
type FN =
  | "blueBundlesV1Supply"
  | "blueBundlesV1SupplyCollateralAndBorrow"
  | "blueBundlesV1RepayAndWithdrawCollateral"
  | "blueBundlesV1Withdraw"
  | "blueBundlesV1MigrateBorrowPosition";
const enc = <T extends { type: string; args: Record<string, unknown> }>(o: {
  p: C & { nativeAmount?: bigint };
  fn: FN;
  args: readonly unknown[];
  action: T;
}): Readonly<Transaction<T>> => {
  let tx = {
    to: getChainAddress(o.p.chainId, "bundles.blueBundlesV1"),
    value: o.p.nativeAmount ?? 0n,
    data: encodeFunctionData({
      abi: blueBundlesV1Abi,
      functionName: o.fn,
      args: o.args as never,
    }),
  };
  if (o.p.metadata) tx = addTransactionMetadata(tx, o.p.metadata);
  return deepFreeze({ ...tx, action: o.action });
};
export const blueBundlesV1Supply = (
  p: C & {
    market: MarketParams;
    assets: bigint;
    tokenPermit?: BlueBundlesTokenPermit;
    nativeAmount?: bigint;
  },
): Readonly<Transaction<BlueBundlesV1SupplyAction>> => {
  if (p.assets <= 0n) throw new NonPositiveInputError("assets", p.assets);
  return enc({
    p,
    fn: "blueBundlesV1Supply",
    args: [
      p.market,
      p.assets,
      p.tokenPermit ?? emptyPermit,
      p.referralFeePct ?? 0n,
      p.referralFeeRecipient ?? zeroAddress,
      p.deadline,
    ],
    action: {
      type: "blueBundlesV1Supply",
      args: {
        market: p.market.id,
        assets: p.assets,
        onBehalf: p.userAddress,
        deadline: p.deadline,
      },
    },
  });
};
export const blueBundlesV1SupplyCollateralAndBorrow = (
  p: C & {
    market: MarketParams;
    collateralAssets: bigint;
    borrowAssets: bigint;
    maxLtv: bigint;
    tokenPermit?: BlueBundlesTokenPermit;
    signedAuthorization?: BlueBundlesSignedAuthorization;
    reallocations?: readonly VaultV2BlueReallocation[];
    nativeAmount?: bigint;
  },
): Readonly<Transaction<BlueBundlesV1SupplyCollateralAndBorrowAction>> =>
  enc({
    p,
    fn: "blueBundlesV1SupplyCollateralAndBorrow",
    args: [
      p.market,
      p.collateralAssets,
      p.borrowAssets,
      p.maxLtv,
      p.tokenPermit ?? emptyPermit,
      p.signedAuthorization ?? emptyBlueBundlesAuthorization,
      alloc(p.reallocations ?? [], p.market),
      p.referralFeePct ?? 0n,
      p.referralFeeRecipient ?? zeroAddress,
      p.deadline,
    ],
    action: {
      type: "blueBundlesV1SupplyCollateralAndBorrow",
      args: {
        market: p.market.id,
        collateralAssets: p.collateralAssets,
        borrowAssets: p.borrowAssets,
        onBehalf: p.userAddress,
        deadline: p.deadline,
      },
    },
  });
export const blueBundlesV1RepayAndWithdrawCollateral = (
  p: C & {
    market: MarketParams;
    repayAssets: bigint;
    repayShares: bigint;
    maxRepayAssets: bigint;
    collateralAssets: bigint;
    maxLtv: bigint;
    tokenPermit?: BlueBundlesTokenPermit;
    signedAuthorization?: BlueBundlesSignedAuthorization;
    nativeAmount?: bigint;
  },
): Readonly<Transaction<BlueBundlesV1RepayAndWithdrawCollateralAction>> =>
  enc({
    p,
    fn: "blueBundlesV1RepayAndWithdrawCollateral",
    args: [
      p.market,
      p.repayAssets,
      p.repayShares,
      p.maxRepayAssets,
      p.collateralAssets,
      p.maxLtv,
      p.tokenPermit ?? emptyPermit,
      p.signedAuthorization ?? emptyBlueBundlesAuthorization,
      p.referralFeePct ?? 0n,
      p.referralFeeRecipient ?? zeroAddress,
      p.deadline,
    ],
    action: {
      type: "blueBundlesV1RepayAndWithdrawCollateral",
      args: {
        market: p.market.id,
        repayAssets: p.repayAssets,
        repayShares: p.repayShares,
        collateralAssets: p.collateralAssets,
        onBehalf: p.userAddress,
        deadline: p.deadline,
      },
    },
  });
export const blueBundlesV1Withdraw = (
  p: C & {
    market: MarketParams;
    withdrawAssets: bigint;
    withdrawShares: bigint;
    signedAuthorization?: BlueBundlesSignedAuthorization;
    reallocations?: readonly VaultV2BlueReallocation[];
  },
): Readonly<Transaction<BlueBundlesV1WithdrawAction>> =>
  enc({
    p,
    fn: "blueBundlesV1Withdraw",
    args: [
      p.market,
      p.withdrawAssets,
      p.withdrawShares,
      p.signedAuthorization ?? emptyBlueBundlesAuthorization,
      alloc(p.reallocations ?? [], p.market),
      p.referralFeePct ?? 0n,
      p.referralFeeRecipient ?? zeroAddress,
      p.deadline,
    ],
    action: {
      type: "blueBundlesV1Withdraw",
      args: {
        market: p.market.id,
        withdrawAssets: p.withdrawAssets,
        withdrawShares: p.withdrawShares,
        onBehalf: p.userAddress,
        deadline: p.deadline,
      },
    },
  });
export const blueBundlesV1MigrateBorrowPosition = (
  p: C & {
    sourceMarket: MarketParams;
    destinationMarket: MarketParams;
    maxLtv: bigint;
    signedAuthorization?: BlueBundlesSignedAuthorization;
    reallocations?: readonly VaultV2BlueReallocation[];
  },
): Readonly<Transaction<BlueBundlesV1MigrateBorrowPositionAction>> => {
  if (p.sourceMarket.id === p.destinationMarket.id)
    throw new RefinanceSameMarketError(p.sourceMarket.id);
  if (
    !isAddressEqual(p.sourceMarket.loanToken, p.destinationMarket.loanToken) ||
    !isAddressEqual(
      p.sourceMarket.collateralToken,
      p.destinationMarket.collateralToken,
    )
  )
    throw new RefinanceTokenMismatchError(
      p.sourceMarket.id,
      p.destinationMarket.id,
    );
  return enc({
    p,
    fn: "blueBundlesV1MigrateBorrowPosition",
    args: [
      p.sourceMarket,
      p.destinationMarket,
      p.maxLtv,
      p.signedAuthorization ?? emptyBlueBundlesAuthorization,
      alloc(p.reallocations ?? [], p.destinationMarket),
      p.referralFeePct ?? 0n,
      p.referralFeeRecipient ?? zeroAddress,
      p.deadline,
    ],
    action: {
      type: "blueBundlesV1MigrateBorrowPosition",
      args: {
        sourceMarket: p.sourceMarket.id,
        destinationMarket: p.destinationMarket.id,
        onBehalf: p.userAddress,
        deadline: p.deadline,
      },
    },
  });
};
