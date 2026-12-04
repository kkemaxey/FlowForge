# Assigner comparison

The four planners from the design doc's 2 x 2, run on the same floor and the same
orders. The simulator walks the real path round the racks, so it is the ground truth.

| | Manhattan cost | Walking-path cost |
|---|---|---|
| **Greedy** | `greedy_v1` (baseline) | `greedy_path` |
| **Hungarian** | `hungarian_manhattan` | `hungarian_path` |

**Setup:** the seeded 10 x 10 floor, 10 workers, 30 simulated minutes per run, three
seeds (7, 11, 23). Stock is multiplied 20x and random exceptions are off, so the only
thing that changes between runs is the planner. Two loads: **30 orders/min** (busy) and
**40 orders/min** (overloaded).

## Results (average of 3 seeds, change vs. baseline)

**30 orders/min**

| Planner | Tasks/hr | Walk/task (cells) | Mean order time (s) | p90 order time (s) |
|---|---|---|---|---|
| `greedy_v1` | 3553 | 3.61 | 37.3 | 68.3 |
| `greedy_path` | 3557 (+0.1%) | 3.49 (−3.1%) | 27.6 (**−26.1%**) | 52.9 (**−22.5%**) |
| `hungarian_manhattan` | 3551 (−0.1%) | 3.57 (−0.9%) | 35.9 (−3.8%) | 69.4 (+1.6%) |
| `hungarian_path` | 3555 (+0.1%) | 3.42 (−5.2%) | 27.6 (**−26.1%**) | 50.5 (**−26.1%**) |

**40 orders/min**

| Planner | Tasks/hr | Walk/task (cells) | Mean order time (s) | p90 order time (s) |
|---|---|---|---|---|
| `greedy_v1` | 4470 | 1.82 | 97.2 | 210.7 |
| `greedy_path` | 4508 (+0.9%) | 1.70 (−6.6%) | 72.5 (**−25.4%**) | 163.6 (**−22.4%**) |
| `hungarian_manhattan` | 4473 (+0.1%) | 1.81 (−0.5%) | 100.9 (+3.8%) | 218.9 (+3.9%) |
| `hungarian_path` | 4513 (+1.0%) | 1.69 (−7.3%) | 64.7 (**−33.4%**) | 148.6 (**−29.5%**) |

- **Tasks/hr:** work finished per simulated hour.
- **Walk/task:** cells walked per task, by the real path.
- **Order time:** from an order arriving to its last pick. p90 means 90% of orders
  finished within that time.

## What it means

1. **The right distance is the win.** Using the real walking path instead of Manhattan
   cuts order time by about **25%**, and by up to **33%** under overload. Every seed
   agrees.
2. **The average walk barely moves (3–7%), but order time drops a lot.** Manhattan is
   usually fine. Its rare "2 cells away, really 12" trips delay an order's last task,
   and the path planners avoid exactly those.
3. **Hungarian matching alone does nothing.** It averages −4% to +4%, and single seeds
   swing both ways (−13% to +9%), which is noise. Workers free up one at a time, so
   there's rarely a batch to optimize. The design doc predicted this.
4. **Both changes together are best when the floor is overloaded.** `hungarian_path`
   is the fastest at 40 orders/min (−33%), because a backlog gives Hungarian several
   idle workers to match at once.
5. **Throughput doesn't separate them** (±1%). The floor keeps up with the incoming
   orders, so tasks/hr equals demand. The gain shows up as speed, not volume.

**Recommendation:** run the background loop on `hungarian_path` for the demo and any
busy floor; `greedy_path` is a near-equal, simpler fallback at moderate load
(`ASSIGNER_ALGORITHM` in `backend/.env`).

## Per seed

Mean order time in seconds (change vs. `greedy_v1` for that seed):

| Load | Seed | `greedy_v1` | `greedy_path` | `hungarian_manhattan` | `hungarian_path` |
|---|---|---|---|---|---|
| 30/min | 7 | 34.8 | 26.2 (−25%) | 34.3 (−1%) | 27.2 (−22%) |
| 30/min | 11 | 36.7 | 26.2 (−29%) | 31.8 (−13%) | 25.9 (−29%) |
| 30/min | 23 | 40.5 | 30.4 (−25%) | 41.7 (+3%) | 29.7 (−27%) |
| 40/min | 7 | 86.3 | 53.9 (−38%) | 82.1 (−5%) | 56.8 (−34%) |
| 40/min | 11 | 85.4 | 65.7 (−23%) | 89.4 (+5%) | 61.6 (−28%) |
| 40/min | 23 | 119.9 | 97.8 (−18%) | 131.1 (+9%) | 75.7 (−37%) |

## Limits

- Simulated floor with stock multiplied and no random exceptions: this measures the
  planner, not the whole system.
- Every planner minimizes travel for the current pass only; none looks at deadlines or
  future orders.

## Reproduce

```bash
cd backend
python -m app.modules.simulation.compare --seed 7 --order-rate 30
python -m app.modules.simulation.compare --seed 11 --order-rate 40 --json results.json
```

Each run takes about 4 minutes and needs no Docker.
