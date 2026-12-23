# Pitch video

1:49, narrated and captioned: [landing/demo/lattice-pitch.mp4](../../landing/demo/lattice-pitch.mp4), also at
[/demo/](https://lattice-vaults.vercel.app/demo/).

The app parts were filmed on 23 Dec 2026 on BNB Chain testnet with two test wallets in a real browser. That is not MetaMask. The
waiting is cut, some clicks are sped up, and the diagram is an illustration. The voice is computer-generated.

| Time | Screen | Words |
|---|---|---|
| 0:00 | Home page | This is Lattice. You earn on Venus without showing how much you hold. On a public chain, every deposit is a public number next to your address. |
| 0:09 | Raw data of the two 250 U transactions | Here is a real deposit: 250 U, straight into Venus. U is a dollar stablecoin. Anyone can read the 250. This is the same 250 U, through Lattice. The amount is encrypted. |
| 0:23 | Diagram (illustration) | Your amount is encrypted in your browser. Deposits are added up while they are still encrypted. Zama opens only the total, and that one number goes to Venus. You hold a private share, and it earns Venus's rate. |
| 0:36 | App, deposit | Let's use the real app on testnet. I deposit 100 U. A second wallet joins with its own amount. |
| 0:44 | App, the same deposit, waiting cut | Deposits wait a few minutes, so the amounts mix. Then the total goes to Venus. The chain shows 150 from two wallets. My part is still private. |
| 0:54 | My position | Only I can open my position. It hides itself again after 30 seconds. |
| 0:59 | My position, sharing | My accountant needs the number. So I share it with one address, for one day. |
| 1:04 | The second wallet's screen | They open it, and read my position. They can never move the money. |
| 1:09 | My position | Then I take it back. |
| 1:12 | The second wallet's screen | Their next look is refused. |
| 1:15 | App, withdraw, waiting cut | There is no lock. I withdraw the same way, and get private U back, with interest. |
| 1:20 | App, turn private U into plain U | I can also turn it into plain U. That step is public, and the app says so first. |
| 1:26 | Judge page, live checks | Don't trust us. Press this, and your browser re-checks our transactions. |
| 1:31 | Judge page, not proven yet | Now the limits. This is testnet, and it is not audited. If only two people deposit together, each can work out the other's amount. |
| 1:39 | End card | Try it in 90 seconds, no wallet, at lattice-vaults.vercel.app. Lattice. Earn on Venus. Keep your balance private. |

## Transactions in the video

Wallet A is the depositor. Wallet B is the second depositor, and plays the accountant.

| Wallet | Step | Transaction |
|---|---|---|
| A | Deposit, encrypted | [`0x613a…225a`](https://testnet.bscscan.com/tx/0x613a0c4477cd197363fef943861d809baaed7bcad03766f7641c2d09ecf9225a) |
| B | Deposit, encrypted | [`0x425b…b429`](https://testnet.bscscan.com/tx/0x425b277a6dfc871c4740cab469d61984ebd5f251047d720edfa5b2baf4afb429) |
| A | Send the group on | [`0xf6b0…d3be`](https://testnet.bscscan.com/tx/0xf6b0ddc1182a80d40776645d709036fe0b4cc354d0204bcadb164f4bd9d1d3be) |
| A | Settle it with Venus | [`0x68be…6148`](https://testnet.bscscan.com/tx/0x68be8c8800bab28ff74647796b19b1b19b25a0dd33e54585d0e1d95173c96148) |
| A | Collect | [`0x6add…8429`](https://testnet.bscscan.com/tx/0x6add44fb0affe4f82fdf8668d79f25db8057dc9729ffaaa0cf3566b6ef2a8429) |
| A | Share for one day | [`0xf6a5…d40b`](https://testnet.bscscan.com/tx/0xf6a5d590ead93c9ce64e14d78fcfc42201d1824624534cc41ac12816f97ed40b) |
| A | Take it back | [`0xc056…fba4`](https://testnet.bscscan.com/tx/0xc0566444d2b1144d49446e107db01008d8a0bf21300f0c02d51d3364da44fba4) |
| A | Withdraw, encrypted | [`0x9dd2…c80d`](https://testnet.bscscan.com/tx/0x9dd23d92f2e29d0b8b54914fafbce1906964cf89104a75b00581b9efe725c80d) |
| B | Withdraw, encrypted | [`0x3fc5…d61f`](https://testnet.bscscan.com/tx/0x3fc5883f9f695b152328a8d892696dbed375480c490d36a636894dc29bc7d61f) |
| A | Send the group on | [`0xc618…63fc`](https://testnet.bscscan.com/tx/0xc618b33aa3fd2df125f4a380a24cedcb8294505d6cecd9edde2a61255aa263fc) |
| A | Settle it with Venus | [`0x83d3…70dc`](https://testnet.bscscan.com/tx/0x83d3e696393828d833fed6c1d1b14a9baad63788f838d78d6441709f8a6b70dc) |
| A | Collect | [`0xa663…738f`](https://testnet.bscscan.com/tx/0xa663a55f322c3a82fe55512ad6734d92078ba9f61745ecfcc5ef60936034738f) |
| A | Ask to turn 20 U into plain U | [`0x372b…5a00`](https://testnet.bscscan.com/tx/0x372bd5cd759d6b2c70afcfe8dd61330095e29d5476d7038af5cd60bed41f5a00) |
| A | Get the plain U | [`0x4a8a…4ed2`](https://testnet.bscscan.com/tx/0x4a8a91673f0b7347def38127deed383adad90dd7e2c33d9429dedab971bd4ed2) |
