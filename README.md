# Sudoku Puzzle Generator

This web app generates Sudoku puzzles for you to replicate and solve manually on a piece of paper. It's designed for those who prefer the traditional method of solving Sudoku puzzles with a pen or pencil. A second mode lets you solve the same puzzle on the screen instead.

## Features

- Generates unique Sudoku puzzles at four levels: Easy (green), Medium (yellow), Hard (red), and Very Hard (black).
- Hard can be solved with singles, locked candidates, and naked pairs; Very Hard may need trial and error.
- Displays a Sudoku grid with some cells pre-filled according to the selected difficulty level.
- Toggles between the puzzle and its solution, with original clues in bold black and answer digits in blue.
- The switch below the answer button chooses “종이에 풀기” (solve on paper, the default) or “화면에서 풀기” (solve on screen). The browser remembers the last mode used.
- In on-screen mode, an entered digit turns red when it repeats in its row, column, or 3×3 box. A full board with duplicates shows a message explaining the clash. Completion is checked against the saved solution.
- In on-screen mode, “틀린 곳 확인” compares your entries with the solution only when you tap it. It frames each wrong entry in red on your own board and reveals no other answers. A message counts the framed cells. A frame goes away when you change that cell and returns if the same wrong digit comes back, by undo or by typing it again. If nothing you entered is wrong, a message says so.
- Saves the current puzzle, difficulty, answer view, and on-screen entries so they survive a page reload.
- Simple, clean, and user-friendly interface.
- **Supports Korean language only** this is because I developed this app for my Korean parents.

## How to Use

1. Choose Easy (green), Medium (yellow), Hard (red), or Very Hard (black). Confirm to start a new puzzle. The confirmation warns about losing any numbers you have entered. The first visit starts at Hard.
2. To solve on paper, copy the displayed Sudoku puzzle onto a piece of paper.
   - To solve on screen, tap “화면에서 풀기”, select a cell, and use the pad. It contains digits 1–9, “지우기” to erase a digit, “되돌리기” to undo the last edit, and “틀린 곳 확인” to frame the digits you entered that are wrong. A hint below the board asks you to select a cell or explains that the clue is fixed. Completing the puzzle shows a message and locks editing, undo, and the check. On a computer, the number keys, Backspace, and the arrow keys also work.
3. In paper mode, “정답 확인” opens a confirmation. In on-screen mode, “정답 보기” opens a confirmation that explains it will reveal the whole solution. A message explains any pink cells, which show where your entries differ from the solution. In either mode, “문제 보기” returns to the puzzle without another confirmation. Your entries are still there when you return to on-screen play.
4. Reloading restores the same puzzle, difficulty, view, mode, and on-screen entries when browser storage is available. Undo history and the red frames from “틀린 곳 확인” reset on reload.

## Asset versions

Bump the shared `?v=N` version on both `styles.css` and `script.js` in `index.html` whenever either file is edited.

## Technologies Used

- HTML
- CSS (with Bootstrap for styling)
- JavaScript

## Game URL 
https://lkh9596.github.io/sudoku/
