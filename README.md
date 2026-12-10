# ASYM

A movement-order computer for **BattleTech: Alpha Strike**. When the two sides have different numbers of units, the side with more units moves several units at a time. ASYM works out how many units each side moves in each pair of movements and shows them as coloured squares. It uses the same housing, display and sounds as [Targeting Solution](https://github.com/TimeforBiscuits/Targeting-Solution), and it works in both portrait and landscape.

## Controls

| Control | Values | Default |
|---|---|---|
| YOU | 0–40 | 4 | units you can move this turn |
| OPFOR | 0–40 | 4 | units the enemy can move this turn |
| INIT | YOU / OPF | YOU | who won Initiative |
| RULE | ACES / CE | ACES | which unequal-numbers procedure to use (see below) |

- **PLOT** draws the breakdown, one square per unit. Each column (each row in portrait) is one pair of movements: the side that lost Initiative moves first, then the winner. Press PLOT again during the animation to skip to the end.
- **NEXT** steps through the pairs during play. The pair that's up is framed and listed on the status line (for example `MOVE 2/5  OPF 1 › YOU 2`), and pairs already moved are dimmed. After the last pair, NEXT starts the same plot over.
- **RESET** puts every control back to its default.
- **CFG** opens the options: housing colour, display colour scheme, unit square colours (YOU / OPFOR), and sound on/off. Your choices and your last setup are remembered.

Don't count units that can't move this turn: immobilized or shut-down units, emplacements, and transported infantry.

## Rules implemented

In both procedures, the side that lost Initiative moves first in every pair, and the counts are checked again before each pair, using the units each side still has to move.

- **ACES**: *"Front Loaded" Unequal Numbers of Units* (BattleTech: Aces rulebook, p. 7). A side with more units left to move than its opponent moves 2. With more than twice as many, it moves 3, and so on: ⌈larger ÷ smaller⌉. This puts the extra moves early in the phase.
- **CE**: *Unequal Number of Units* (Alpha Strike: Commander's Edition, p. 32). A side with twice as many units left moves 2. With three times as many, it moves 3, and so on: ⌊larger ÷ smaller⌋.

If one side has no units left to move, the other side moves all of its remaining units. `npm test` checks the logic against the worked examples in both rulebooks.

## Running it

It's a static web app with no build step.

```bash
npm start          # serves on http://localhost:8080
npm test           # rules tests
```

To put it on your phone, host the folder over HTTPS (for example with GitHub Pages: Settings → Pages → deploy from the branch). Open the page in Safari and choose **Share → Add to Home Screen**. It then launches full-screen and works offline through the service worker.

Note: iOS mutes web audio when the ring/silent switch is set to silent.
