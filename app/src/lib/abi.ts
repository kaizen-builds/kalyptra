import { parseAbi } from "viem";

// the payments contract (contracts/contracts/LatticePayments.sol). Encrypted types
// are bytes32 handles on the wire: euint64/externalEuint64/ebool.
export const VAULT_ABI = parseAbi([
  "function token() view returns (address)",
  "function vaultBalanceOf(address account) view returns (bytes32)",
  "function lockedUntil(address account) view returns (uint64)",
  "function payrollRunUsed(address employer, bytes32 runId) view returns (bool)",
  "function deposit(bytes32 encryptedAmount, bytes inputProof)",
  "function withdraw(bytes32 encryptedAmount, bytes inputProof)",
  "function runPayroll(bytes32 runId, address[] recipients, bytes32[] encryptedAmounts, bytes[] inputProofs)",
  "function createClaim(bytes32 claimId, address boundTo, address ephemeral, uint64 expiry, bytes32 encryptedAmount, bytes inputProof)",
  "function claim(bytes32 secret, bytes signature)",
  "function refundClaim(bytes32 claimId)",
  "function getClaim(bytes32 claimId) view returns (address funder, address boundTo, address ephemeral, uint64 expiry, bytes32 amount, bool claimed, bool refunded)",
  "function createProof(uint64 threshold, uint64 lockSeconds) returns (uint256 proofId)",
  "function revealProof(uint256 proofId, bool outcome, bytes decryptionProof)",
  "function getProof(uint256 proofId) view returns (address holder, uint64 threshold, uint64 createdAt, uint64 expiresAt, bytes32 result, bool revealed, bool outcome)",
  "function nextProofId() view returns (uint256)",
  "event ProofCreated(uint256 indexed proofId, address indexed holder, uint64 threshold, uint64 expiresAt)",
  // Custom errors, copied from LatticePayments.sol so viem can name a revert
  // (test/abi.test.ts checks this list against the contract source).
  "error ZeroAddress()",
  "error VaultLocked(uint64 lockedUntil)",
  "error EmptyBatch()",
  "error BatchTooLarge(uint256 size)",
  "error LengthMismatch()",
  "error PayrollRunAlreadyUsed(bytes32 runId)",
  "error ClaimAlreadyExists(bytes32 claimId)",
  "error ClaimNotFound(bytes32 claimId)",
  "error ClaimAlreadySettled(bytes32 claimId)",
  "error ClaimExpired(bytes32 claimId)",
  "error ClaimNotExpired(bytes32 claimId)",
  "error ClaimBoundToOther(address boundTo)",
  "error BadClaimSignature()",
  "error NotClaimFunder()",
  "error ExpiryInPast()",
  "error ExpiryTooFar()",
  "error BadProofLock()",
  "error ProofNotFound(uint256 proofId)",
  "error ProofAlreadyRevealed(uint256 proofId)",
]);

// USDCMock test token: mint is a faucet convenience, not ERC-20 standard.
export const USDC_MOCK_ABI = parseAbi([
  "function mint(address to, uint256 amount)",
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
]);

// the vault contract (contracts/contracts/LatticeYieldGate.sol), deployed
// on BSC testnet 20 Dec 2026. Encrypted types are bytes32 handles.
export const GATE_ABI = parseAbi([
  "function token() view returns (address)",
  "function vaultCount() view returns (uint256)",
  "function getVault(uint256 vaultId) view returns (((string name, uint16 apyBps, uint8 risk, uint32 lockSeconds, uint16 entryFeeBps, uint16 exitFeeBps, bool gated, address auditor, bytes32 strategyCommitment, uint64 minTicket) terms, address curator, bool paused, uint32 depositors))",
  "function isEligible(uint256 vaultId, address account) view returns (bool)",
  "function positionOf(uint256 vaultId, address account) view returns (bytes32)",
  "function reserveOf(uint256 vaultId) view returns (bytes32)",
  "function lastTicketOk(uint256 vaultId, address account) view returns (bytes32)",
  "function lastDepositAt(uint256 vaultId, address account) view returns (uint64)",
  "function unlockAt(uint256 vaultId, address account) view returns (uint64)",
  "function deposit(uint256 vaultId, bytes32 encryptedAmount, bytes inputProof)",
  "function exit(uint256 vaultId)",
  "event VaultCreated(uint256 indexed vaultId, address indexed curator, string name, bytes32 strategyCommitment)",
  "event Deposited(uint256 indexed vaultId, address indexed account)",
  "event Exited(uint256 indexed vaultId, address indexed account)",
  "event ReserveFunded(uint256 indexed vaultId)",
  "error ZeroAddress()",
  "error UnknownVault(uint256 vaultId)",
  "error NotCurator()",
  "error BadTerms()",
  "error VaultPaused(uint256 vaultId)",
  "error NotEligible(uint256 vaultId, address account)",
  "error Locked(uint64 until)",
  "error NoPosition()",
]);
