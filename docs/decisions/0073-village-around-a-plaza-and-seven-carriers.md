# 0073. Campus around a plaza, one carrier per move

- Date: 2026-12-26
- Status: Accepted. Supersedes the move list of 0072 and the two straight rows along the canal (0040).

## Context
The directed moves of 0072 still pushed one flying card, and the owner saw two straight rows of
buildings beside a canal as unnatural, so every move felt like the same slide.

## Options considered
1. Plaza: seven buildings around a fountain on rising terraces, all facing the centre (chosen).
2. Kampung on a hill: a winding alley with buildings at different angles.
3. Keep the rows and only change the camera.

## Decision
Option 1, decided by Farrez ("Bangun denah A"). The moves are his original list, one carrier each:
window, paper plane, TV screen, courier on a bicycle, crane crate, conveyor belt, drone.

## Reasoning
In Farrez's words: "beberapa bangunan yang mengelilingi sebuah alun-alun atau taman pusat air
mancur", and on the moves: "kenapa skenarionya harus dipaksakan kartu terbang?"

## Consequences
- The window is a small gatehouse over the plaza edge. Flying through a building wall needs a turn
  above 180 deg/s, which the comfort tests forbid.
- The TV is the profile screen in the situs building: it shows the next view (second camera), so the
  cut is not visible. One extra render target, created only for that move.
- Carriers turn to face the travel direction when scrolling back. The camera path is identical.
- Menu jumps rise to 16 m so the whole village is visible.
- The buildings were re-baked (0070) because they now stand at any angle.
- Revisit if a carrier reads as a gimmick on phones; the ad-style cuts from the previs board remain
  an option per move.
