import { parseAbi } from "viem";

// KalyptraVault (contracts/contracts/KalyptraVault.sol). Encrypted types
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
  // Custom errors, copied from KalyptraVault.sol so viem can name a revert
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
