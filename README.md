# Sudoku Puzzle Generator

This web app generates Sudoku puzzles for you to replicate and solve manually on a piece of paper. It's designed for those who prefer the traditional method of solving Sudoku puzzles with a pen or pencil. A second mode lets you solve the same puzzle on the screen instead.

## Features

- Generates unique Sudoku puzzles at four levels: Easy (green), Medium (yellow), Hard (red), and Very Hard (black).
- Hard can be solved with singles, locked candidates, and naked pairs; Very Hard may need trial and error.
- Displays a Sudoku grid with some cells pre-filled according to the selected difficulty level.
- Toggles between the puzzle and its solution, with original clues in bold black and answer digits in blue.
- Two modes, switched above the board: “종이에 풀기” (solve on paper, the default) shows the clues only; “화면에서 풀기” (solve on screen) adds a number pad, pencil-mark notes and undo. The last mode used is remembered on each device.
- In on-screen mode, a digit that repeats in its row, column or 3x3 box turns red. Entries are never compared with the solution while you play.
- Saves the current puzzle, difficulty, answer view, and on-screen entries and notes so they survive a page reload.
- Simple, clean, and user-friendly interface.
- **Supports Korean language only** this is because I developed this app for my Korean parents.

## How to Use

1. **Select Difficulty**: Choose Easy (green), Medium (yellow), Hard (red), or Very Hard (black). Confirm to start a new puzzle. The first visit starts at Hard.
2. **Replicate and Solve**: Copy the displayed Sudoku puzzle onto a piece of paper and solve it manually.
   - **Or solve on screen**: Tap “화면에서 풀기”, tap a cell, then tap a number. “지우기” clears the cell and “되돌리기” undoes the last change. Tap “메모: 끔” (Notes: off) to turn notes on (“메모: 켬”), so numbers go in as small pencil marks instead. Placing a number removes that number's pencil marks from its row, column and box. A message appears when the board is complete. On a computer, the number keys, Backspace and the arrow keys also work.
3. **Toggle Answer**: Click the blue “정답 확인” (Show Answer) button and confirm to view the solution. It becomes “문제 보기” (View Puzzle); click again to return to the puzzle without another confirmation. In on-screen mode, cells where your number was wrong are tinted red, and your entries come back unchanged when you return to the puzzle.
4. **Return Later**: Reloading restores the same puzzle, difficulty, view, mode, and on-screen entries and notes when browser storage is available. Undo history is not kept across a reload.

## Technologies Used

- HTML
- CSS (with Bootstrap for styling)
- JavaScript

## Game URL 
https://lkh9596.github.io/sudoku/
