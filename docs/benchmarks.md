# Benchmarks

## Question

How much faster are prefix sums than brute force when looking for the best meeting time, and what does it depend on?

## Short answer

- With 1,000 synthetic people, prefix sums are **about 2 to 3 times faster** for meetings between 30 minutes and 8 hours.
- Brute force **wins** when the meeting takes the whole day: there is only one possible window per day, so building the sums never pays off.
- At the real size of the app (20 people) both take less than 0.2 ms. There, prefix sums keep the cost independent of the meeting length, but nobody would notice the difference.

![Speedup by meeting length](img/speedup.svg)

## Cost model

I wrote down what I expected before measuring. P is the number of people, S the slots of the event, D the slots of the meeting and W = days × (slots per day − D + 1) the possible windows. Counting only memory reads, when everybody is always free:

| Algorithm   | Reads                                                                     |
| ----------- | ------------------------------------------------------------------------- |
| Brute force | P · (S + W · D): validation, then D slots per window                      |
| Prefix sums | P · (S + S + 2W): validation, building the sums, then two sums per window |

The model predicts that brute force wins for very short meetings and that the advantage of prefix sums grows with D up to 4.5×.

## Method

- **Same work, checked.** Before timing a case, both results are compared with `assert.deepEqual`.
- **Fair baseline.** Brute force stops at the first busy slot of each window, as anyone would write it.
- **Warm-up** of 500 ms per function, because V8 only optimizes code once it is hot. The first case of the process is thrown away: it measured twice as slow even after its warm-up.
- **Batches** of calls that last at least 20 ms, and the **median** of 15 batches.
- **A large young generation** (`--max-semi-space-size=64`). With the default size, the garbage collector doubled the time of brute force in some runs and not in others.
- **Fixed seed**, so every run uses the same schedules.
- Three kinds of schedules: everybody free all day (the worst case of brute force), free in blocks of 30 minutes to 3 hours, and random slots.

```bash
npm run bench         # about one minute
npm run bench:chart   # redraws the chart from the last run
```

## Environment

|        |                                                              |
| ------ | ------------------------------------------------------------ |
| Date   | 2026-12-27                                                   |
| Node   | v26.13.0                                                     |
| CPU    | Intel Xeon at 2.10 GHz, 2 virtual cores, 2 MB of L2 per core |
| System | Linux 6.18 on a virtual machine                              |

The proportions are more useful than the milliseconds. In three complete runs, most cells changed by less than 10%; the worst one changed by 27%.

## Results

### Doubling the number of people

14 days × 48 slots, D = 8, everybody free. If the time is linear in P, doubling P doubles the time.

| People | Brute force (ms) | T(2P)/T(P) | Prefix sums (ms) | T(2P)/T(P) |
| -----: | ---------------: | ---------: | ---------------: | ---------: |
|    250 |             3.06 |          – |            0.985 |          – |
|    500 |             5.53 |      1.81× |             1.90 |      1.93× |
|   1000 |             12.3 |      2.22× |             3.98 |      2.09× |
|   2000 |             25.2 |      2.06× |             8.09 |      2.03× |
|   4000 |             58.7 |      2.33× |             16.1 |      1.99× |
|   8000 |              243 |      4.14× |             33.5 |      2.08× |

### Changing the length of the meeting

1,000 people, 14 days × 48 slots. Speedup of prefix sums over brute force:

| D (slots) | Meeting | Model (all free) | All free | Free in blocks | Random slots |
| --------: | ------: | ---------------: | -------: | -------------: | -----------: |
|         1 |  30 min |            0.50× |    2.88× |          1.92× |        1.73× |
|         2 |     1 h |            0.75× |    2.81× |          2.02× |        2.09× |
|         4 |     2 h |            1.23× |    3.04× |          2.39× |        2.61× |
|         8 |     4 h |            2.11× |    3.10× |          2.70× |        2.17× |
|        16 |     8 h |            3.56× |    3.34× |          2.31× |        2.95× |
|        32 |    16 h |            4.55× |    2.84× |          1.43× |        2.08× |
|        48 |    24 h |            0.98× |    0.46× |          0.27× |        0.28× |

### The size of the real product

20 people, 14 days × 28 slots, free in blocks.

| D (slots) | Brute force (ms) | Prefix sums (ms) | Speedup |
| --------: | ---------------: | ---------------: | ------: |
|         2 |            0.147 |           0.0895 |   1.64× |
|         4 |            0.113 |           0.0704 |   1.61× |

### Same checks, different loop order

The checks of brute force alone, visiting memory in two different orders. D = 8, everybody free.

| People | Window by window (ns per check) | Person by person (ns per check) |
| -----: | ------------------------------: | ------------------------------: |
|   1000 |                            19.0 |                            18.5 |
|   2000 |                            19.4 |                            18.7 |
|   4000 |                            30.0 |                            18.5 |
|   8000 |                            43.6 |                            18.6 |

## What I learned

**The model was wrong for short meetings.** Dividing the time of brute force by its (window, person) checks gives 18 ns with D = 1 and 40 ns with D = 32: a fixed cost of about 17 ns, plus only 0.7 ns per slot. Starting a check costs as much as reading some 24 consecutive slots. Big O hides that constant, and in short meetings the constant is everything.

**Removing the factor D was not enough.** My first version with prefix sums still built a list of attendees for every window, like brute force does, and was only 1.2 times faster with D = 8. The current one goes person by person, only counts, and collects names just for the blocks it returns.

**The order of the loops matters as much as the algorithm.** With 8,000 people, brute force takes four times longer than with 4,000 instead of twice. The last table repeats the same checks in both orders: going window by window jumps to another person's array on every check, and the cost per check doubles once the schedules (5.4 MB) no longer fit in the L2 cache. Going person by person, it does not change.

**The doubling experiment found a mistake in my own baseline.** The first version of brute force grew almost 4× each time P doubled, even with few people. It was looking for the missing people of every block with `includes()`, which is O(P²). With that mistake the benchmark said "36 times faster", and none of it came from prefix sums. The baseline was fixed before publishing these numbers.

**Validation can cost more than the algorithm.** Checking the slots with `findIndex()` and a callback took half of the time of a search. A plain loop does the same work 8 times faster.
