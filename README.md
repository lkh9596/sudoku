# Sudoku Puzzle Generator

This web app generates Sudoku puzzles for you to replicate and solve manually on a piece of paper. It's designed for those who prefer the traditional method of solving Sudoku puzzles with a pen or pencil.

## Features

- Generates unique Sudoku puzzles at four levels: Easy (green), Medium (yellow), Hard (red), and Very Hard (black).
- Hard can be solved with singles, locked candidates, and naked pairs; Very Hard may need trial and error.
- Displays a Sudoku grid with some cells pre-filled according to the selected difficulty level.
- Toggles between the puzzle and its solution, with original clues in bold black and answer digits in blue.
- Saves the current puzzle, difficulty, and answer view so they survive a page reload.
- Simple, clean, and user-friendly interface.
- **Supports Korean language only** this is because I developed this app for my Korean parents.

## How to Use

1. **Select Difficulty**: Choose Easy (green), Medium (yellow), Hard (red), or Very Hard (black). Confirm to start a new puzzle. The first visit starts at Hard.
2. **Replicate and Solve**: Copy the displayed Sudoku puzzle onto a piece of paper and solve it manually.
3. **Toggle Answer**: Click the blue “정답 확인” (Show Answer) button and confirm to view the solution. It becomes “문제 보기” (View Puzzle); click again to return to the puzzle without another confirmation.
4. **Return Later**: Reloading restores the same puzzle, difficulty, and view when browser storage is available.

## Technologies Used

- HTML
- CSS (with Bootstrap for styling)
- JavaScript

## Game URL 
https://lkh9596.github.io/sudoku/
