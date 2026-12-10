# Sudoku Puzzle Generator

This web app generates Sudoku puzzles for you to replicate and solve manually on a piece of paper. It's designed for those who prefer the traditional method of solving Sudoku puzzles with a pen or pencil. A second mode lets you solve the same puzzle on the screen instead.

## Features

- Generates unique Sudoku puzzles at four levels: Easy (green), Medium (yellow), Hard (red), and Very Hard (black).
- “새 게임” opens a chooser with the four levels and “취소”, with the current level ringed. The current level is also shown as text beside the button.
- Hard can be solved with singles, locked candidates, and naked pairs; Very Hard may need trial and error.
- Displays a Sudoku grid with some cells pre-filled according to the selected difficulty level.
- Toggles between the puzzle and its solution, with original clues in bold black and answer digits in blue.
- The switch below the answer button chooses “종이에 풀기” (solve on paper, the default) or “화면에서 풀기” (solve on screen). The browser remembers the last mode used.
- During on-screen play, an entered digit turns red when it repeats in its row, column, or 3×3 box. On a full board with duplicates and no red frames, the default status message explains the clash. A tap can show its own reply until the next pad tap or cell selection. Completion is checked against the saved solution.
- During on-screen play, tapping “틀린 곳 확인” records which digits are wrong in which cells. It frames those entries in red and leaves your digits as entered. The status message says that the numbers in the red-framed cells are wrong and gives their count. A frame stays visible while the cell holds a recorded wrong digit. It goes away when the cell no longer holds one and returns if undo or typing restores one before the check results are cleared. A confirmed “모두 지우기”, a new puzzle, or a reload clears the recorded results. A check that finds no wrong entries says so, even if the board has only its original clues.
- During on-screen play, “힌트” puts the correct digit into the selected cell, replacing a wrong digit if there is one. The hinted digit is an ordinary entry. While the board is unsolved, one “되돌리기” takes back the hint if it is still the most recent edit and the page has not been reloaded. “지우기” or “모두 지우기” can erase it while the board is unsolved. With no cell selected, or with a clue selected, “힌트” shows the same status message as the digit keys and “지우기”. On a cell that already holds the correct digit, it says so and changes nothing. If the digit written by a hint clashes with another digit, the status message tells you the hinted digit is correct and asks you to check the other red digits. Hints are unlimited and need no confirmation. The button is greyed out while a puzzle is being made and on a solved board.
- During on-screen play, “모두 지우기” asks for confirmation and then erases every number you entered, keeping the original clues and the same puzzle. If the wipe is still the most recent edit, one “되돌리기” restores the entries, selected cell, and check results from just before the wipe. The cleared board is saved immediately when browser storage is available. Reloading ends the chance to undo the wipe. The button is greyed out when there are no entries, while a puzzle is being made, and on a solved board.
- Saves the current puzzle, difficulty, answer view, and on-screen entries so they survive a page reload.
- Simple, clean, and user-friendly interface.
- **Supports Korean language only** this is because I developed this app for my Korean parents.

## How to Use

1. The page starts a Hard puzzle when it cannot restore a saved game. Tap “새 게임” and pick Easy (green), Medium (yellow), Hard (red), or Very Hard (black), then confirm to start a new puzzle. The confirmation warns about losing any numbers you have entered. “취소”, a tap outside the chooser, or Esc closes the chooser and changes nothing.
   - A pointer tap to open the chooser or pick a level blocks repeat taps within 24 px for 300 ms. Closing by tapping the dimmed area blocks repeats within 24 px for 600 ms. “취소” blocks repeats over its former button area for 600 ms. Keyboard clicks still work during these holds.
2. To solve on paper, copy the displayed Sudoku puzzle onto a piece of paper.
   - To solve on screen, tap “화면에서 풀기”, select a cell, and use the pad. It contains digits 1–9, “지우기” to erase a digit, “되돌리기” to undo the last edit, “틀린 곳 확인” to frame wrong entries, “힌트” to fill the selected cell with its correct digit, and “모두 지우기” to erase all the digits you entered after a confirmation. The digit keys, “지우기”, and “힌트” show a status message below the board if you have no cell selected or if the selected cell is a fixed clue. Completing the puzzle shows a message and locks editing, undo, “틀린 곳 확인”, “힌트”, and “모두 지우기”. On a computer, the number keys, Backspace, and the arrow keys also work while the chooser is closed.
3. In paper mode, “정답 확인” opens a confirmation. In on-screen mode, “정답 보기” opens a confirmation that explains it will reveal the whole solution. A message explains any pink cells, which show where your entries differ from the solution. In either mode, “문제 보기” returns to the puzzle without another confirmation. Your entries are still there when you return to on-screen play.
4. Reloading restores the same puzzle, difficulty, view, mode, and on-screen entries when browser storage is available. Undo history and recorded check results reset on reload, so any red frames from “틀린 곳 확인” disappear.

## Asset versions

Bump the shared `?v=N` version on both `styles.css` and `script.js` in `index.html` when deploying changes to either file.

## Technologies Used

- HTML
- CSS (with Bootstrap for styling)
- JavaScript

## Game URL 
https://lkh9596.github.io/sudoku/
