import type { MarketParams } from "@morpho-org/blue-sdk";
import { getChainAddress } from "@morpho-org/morpho-ts";
import { erc20Abi, parseSignature } from "viem";
import { readContract } from "viem/actions";
import {
  type BlueBundlesSignedAuthorization,
  blueBundlesV1MigrateBorrowPosition,
  blueBundlesV1RepayAndWithdrawCollateral,
  blueBundlesV1Supply,
  blueBundlesV1SupplyCollateralAndBorrow,
  blueBundlesV1Withdraw,
  emptyBlueBundlesAuthorization,
} from "../../actions/blueBundlesV1/index.js";
import {
  getBlueAuthorizationRequirement,
  getRequirementsApproval,
} from "../../actions/requirements/index.js";
import { validateChainId } from "../../helpers/index.js";
import {
  type ActionRequirement,
  type MorphoClientType,
  type RequirementSignature,
  selectRequirementSignatures,
  type VaultV2BlueReallocation,
} from "../../types/index.js";

type C = {
  userAddress: `0x${string}`;
  referralFeePct?: bigint;
  referralFeeRecipient?: `0x${string}`;
  deadline: bigint;
};
/** BlueBundlesV1 entity surface. */ export type BlueBundlesV1Actions = Pick<
  MorphoBlueBundlesV1,
  | "supply"
  | "supplyCollateralAndBorrow"
  | "repayAndWithdrawCollateral"
  | "withdraw"
  | "migrateBorrowPosition"
>;
/** Chain-scoped BlueBundlesV1 action facade. */
export class MorphoBlueBundlesV1 {
  constructor(
    private readonly client: MorphoClientType,
    private readonly chainId: number,
  ) {}
  private address() {
    validateChainId(this.client.viemClient.chain?.id, this.chainId);
    return getChainAddress(this.chainId, "bundles.blueBundlesV1");
  }
  private async token(o: {
    token: `0x${string}`;
    owner: `0x${string}`;
    amount: bigint;
  }): Promise<readonly ActionRequirement[]> {
    if (o.amount === 0n) return [];
    const spender = this.address();
    const allowance = await readContract(this.client.viemClient, {
      address: o.token,
      abi: erc20Abi,
      functionName: "allowance",
      args: [o.owner, spender],
    });
    return getRequirementsApproval({
      address: o.token,
      chainId: this.chainId,
      args: { spender, spendAmount: o.amount, approvalAmount: o.amount },
      allowances: allowance,
    });
  }
  private async auth(
    userAddress: `0x${string}`,
  ): Promise<readonly ActionRequirement[]> {
    const x = await getBlueAuthorizationRequirement({
      viemClient: this.client.viemClient,
      chainId: this.chainId,
      userAddress,
      supportSignature: this.client.options.supportSignature,
      authorized: this.address(),
    });
    return x ? [x] : [];
  }
  private signed(
    xs: readonly RequirementSignature[] | undefined,
  ): BlueBundlesSignedAuthorization {
    const { authorization } = selectRequirementSignatures(xs, {
      authorization: true,
    });
    if (!authorization) return emptyBlueBundlesAuthorization;
    const { r, s, yParity } = parseSignature(authorization.args.signature);
    return {
      signature: { v: BigInt(yParity + 27), r, s },
      nonce: authorization.args.nonce,
      deadline: authorization.args.deadline,
    };
  }
  /** Prepare supply. */ supply(
    p: C & { market: MarketParams; assets: bigint; nativeAmount?: bigint },
  ) {
    this.address();
    return {
      getRequirements: () =>
        p.nativeAmount
          ? Promise.resolve([])
          : this.token({
              token: p.market.loanToken,
              owner: p.userAddress,
              amount: p.assets,
            }),
      buildTx: () =>
        blueBundlesV1Supply({
          ...p,
          chainId: this.chainId,
          metadata: this.client.options.metadata,
        }),
    };
  }
  /** Prepare collateral supply and/or borrow. */ supplyCollateralAndBorrow(
    p: C & {
      market: MarketParams;
      collateralAssets: bigint;
      borrowAssets: bigint;
      maxLtv: bigint;
      reallocations?: readonly VaultV2BlueReallocation[];
      nativeAmount?: bigint;
    },
  ) {
    this.address();
    return {
      getRequirements: async () => [
        ...(p.nativeAmount
          ? []
          : await this.token({
              token: p.market.collateralToken,
              owner: p.userAddress,
              amount: p.collateralAssets,
            })),
        ...(p.borrowAssets > 0n ? await this.auth(p.userAddress) : []),
      ],
      buildTx: (xs?: readonly RequirementSignature[]) =>
        blueBundlesV1SupplyCollateralAndBorrow({
          ...p,
          chainId: this.chainId,
          signedAuthorization: this.signed(xs),
          metadata: this.client.options.metadata,
        }),
    };
  }
  /** Prepare repay and/or collateral withdrawal. */ repayAndWithdrawCollateral(
    p: C & {
      market: MarketParams;
      repayAssets: bigint;
      repayShares: bigint;
      maxRepayAssets: bigint;
      collateralAssets: bigint;
      maxLtv: bigint;
      nativeAmount?: bigint;
    },
  ) {
    this.address();
    return {
      getRequirements: async () => [
        ...(p.nativeAmount
          ? []
          : await this.token({
              token: p.market.loanToken,
              owner: p.userAddress,
              amount: p.maxRepayAssets,
            })),
        ...(p.collateralAssets > 0n ? await this.auth(p.userAddress) : []),
      ],
      buildTx: (xs?: readonly RequirementSignature[]) =>
        blueBundlesV1RepayAndWithdrawCollateral({
          ...p,
          chainId: this.chainId,
          signedAuthorization: this.signed(xs),
          metadata: this.client.options.metadata,
        }),
    };
  }
  /** Prepare withdrawal. */ withdraw(
    p: C & {
      market: MarketParams;
      withdrawAssets: bigint;
      withdrawShares: bigint;
      reallocations?: readonly VaultV2BlueReallocation[];
    },
  ) {
    this.address();
    return {
      getRequirements: () => this.auth(p.userAddress),
      buildTx: (xs?: readonly RequirementSignature[]) =>
        blueBundlesV1Withdraw({
          ...p,
          chainId: this.chainId,
          signedAuthorization: this.signed(xs),
          metadata: this.client.options.metadata,
        }),
    };
  }
  /** Prepare full borrow-position migration. */ migrateBorrowPosition(
    p: C & {
      sourceMarket: MarketParams;
      destinationMarket: MarketParams;
      maxLtv: bigint;
      reallocations?: readonly VaultV2BlueReallocation[];
    },
  ) {
    this.address();
    return {
      getRequirements: () => this.auth(p.userAddress),
      buildTx: (xs?: readonly RequirementSignature[]) =>
        blueBundlesV1MigrateBorrowPosition({
          ...p,
          chainId: this.chainId,
          signedAuthorization: this.signed(xs),
          metadata: this.client.options.metadata,
        }),
    };
  }
}
