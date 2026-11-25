# Quality rubric

Score each run after reading its final turn (and skimming the others). 1 = poor, 3 = usable, 5 = excellent.
A run "keeps quality" if its total is no more than 2 points below the baseline for the same task, and no single item drops by more than 1.

| Item | Question |
|---|---|
| Correct | Are the facts and the reading of the inputs right? No made-up details? |
| Complete | Did it answer every turn's request? |
| Specific | Is it concrete enough to act on without asking again? |
| Consistent | Does it stay consistent with the inputs and earlier turns? |
| Ready to use | How little editing would I need before using it? |

Record scores in `results/quality.csv`: `run_id,correct,complete,specific,consistent,ready,total,notes`.
