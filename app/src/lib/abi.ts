import { parseAbi } from "viem";

// USDCMock test token: mint is a faucet convenience, not ERC-20 standard.
export const USDC_MOCK_ABI = parseAbi([
  "function mint(address to, uint256 amount)",
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
]);

// the vault contract (contracts/contracts/LatticeYieldGate.sol), deployed
// on BSC testnet 21 Dec 2026. Encrypted types are bytes32 handles.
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
