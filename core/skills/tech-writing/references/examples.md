# Examples

Each example shows one rule from the skill. Copy the move. Do not reuse the wording or the subject.

## An opening with a hook, and the opening it should have been

Bad, in a work document:

> # Courier: one release, checked at every step
>
> A release exists in three forms. Users read the notes. Reviewers read the diff. The servers run a binary.
>
> How does anyone know that the three forms say the same thing?

Good:

> Courier builds, tests and publishes releases of the mobile and web apps. It automates the steps that used to live in shell scripts, but the release owner remains responsible for what ships.

The bad version has a slogan for a title, a three-beat setup and a rhetorical question. The good version says what the tool is and what it does in its first sentence.

## Moves from design proposals

Invented sentences, one per move.

A cost that the design accepts, with its bound and the arithmetic behind it:

> If the cache node fails, at most 1,500 sessions are lost (300 logins per minute, copied to disk every 5 minutes).

A number with its baseline and the ratio:

> The check adds about 40 ms, which is 8% of the 500 ms an upload takes today.

An abstract rule followed by one concrete case:

> A report covers the previous full quarter. The report generated on 3 October covers July to September.

The reason next to a small choice:

> We did not add a separate role for this, because the two methods are never used apart.

What the document leaves out, where a reader could assume otherwise:

> This proposal does not cover refunds. A failed payment still goes to support.

A trap, with what the affected party must do:

> The signature format changes, so clients must be updated first. Every request from an old client will be rejected.

## Passages from published posts

Verbatim. They come from blog posts, so their tone is looser than a work document allows. The posts are ["Gears"](https://ciechanow.ski/gears/) by Bartosz Ciechanowski, "The Log" by Jay Kreps (LinkedIn Engineering, 2013) and ["An Incomplete Guide to Rollups"](https://vitalik.eth.limo/general/2021/01/05/rollup.html) by Vitalik Buterin.

What the reader now has, then what it cannot yet do (from "Gears"):

> So far we’ve been looking at just a single rotating disc, but let’s try to complicate things a little by adding a second disc to our setup.

A new sentence that starts with its connective (from "The Log"):

> This mundane data copying ended up being one of the dominate items for the original development. Worse, any time there was a problem in any of the pipelines, the Hadoop system was largely useless—running fancy algorithms on bad data just produces more bad data.

The simple version failing, then the repair (from "Gears"):

> The friction discs systems we played with so far work perfectly in idealized scenarios, but in practice they’re quite flawed. As soon as the two discs are not in a close contact due to vibration, wear on the touching surfaces, or even manufacturing imprecision, they’ll start slipping. The assumption about the sticking contact point breaks and the mechanism no longer transfers angular velocity and torque as needed:
>
> This problem can be solved by ensuring that the driving wheel physically pushes the driven wheel. This is where gears come in. Because the teeth of two meshed gears are interlocked with each other, the driving gear ends up pressing directly against the driven gear:

The effect first, the name second (from "Gears"):

> The further away from the nut you press the lesser the force needed and the easier it becomes to tighten the nut. If you don’t have a wrench and a nut handy, you can try to open a door by pressing it very close to the hinge. It’s much harder to do compared to pushing the door near the handle – the capability to turn is much smaller.
>
> This turning effect of a force is called torque and it depends on both the applied force F and the length of the lever arm r:

One new term per paragraph, glossed in the sentence that introduces it (from "An Incomplete Guide to Rollups"):

> There is a smart contract on-chain which maintains a state root: the Merkle root of the state of the rollup (meaning, the account balances, contract code, etc, that are "inside" the rollup).
>
> Anyone can publish a batch, a collection of transactions in a highly compressed form together with the previous state root and the new state root (the Merkle root after processing the transactions). The contract checks that the previous state root in the batch matches its current state root; if it does, it switches the state root to the new state root.

An abstract distinction followed by a case with values the reader can check (from "The Log"):

> To understand the difference between these two approaches, let's look at a toy problem. Consider a replicated "arithmetic service" which maintains a single number as its state (initialized to zero) and applies additions and multiplications to this value. The active-active approach might log out the transformations to apply, say "+1", "*2", etc. Each replica would apply these transformations and hence go through the same set of values. The "active-passive" approach would have a single master execute the transformations and log out the result, say "1", "3", "6", etc. This example also makes it clear why ordering is key for ensuring consistency between replicas: reordering an addition and multiplication will yield a different result.

Worked arithmetic, with the result next to its baseline (from "An Incomplete Guide to Rollups"):

> On the existing Ethereum chain, the gas limit is 12.5 million, and each byte of data in a transaction costs 16 gas. This means that if a block contains nothing but a single batch (we'll say a ZK rollup is used, spending 500k gas on proof verification), that batch can have (12 million / 16) = 750,000 bytes of data. As shown above, a rollup for ETH transfers requires only 12 bytes per user operation, meaning that the batch can contain up to 62,500 transactions. At an average block time of 13 seconds, this translates to ~4807 TPS (compared to 12.5 million / 21000 / 13 ~= 45 TPS for ETH transfers directly on Ethereum itself).

Two alternatives rejected in two or three sentences each (from "The Log"):

> The simplest alternative would be to keep state in memory. However if the process crashed it would lose its intermediate state. If state is only maintained over a window, the process could just fall back to the point in the log where the window began. However, if one is doing a count over an hour, this may not be feasible.
>
> An alternative is to simply store all state in a remote storage system and join over the network to that store. The problem with this is that there is no locality of data and lots of network round-trips.

A cost conceded, bounded, and followed by what still holds (from "The Log"):

> Lack of a global order across partitions is a limitation, but we have not found it to be a major one. Indeed, interaction with the log typically comes from hundreds or thousands of distinct processes so it is not meaningful to talk about a total order over their behavior. Instead, the guarantees that we provide are that each partition is order preserving, and Kafka guarantees that appends to a particular partition from a single sender will be delivered in the order they are sent.

The author discounts his own number, then says what survives (from "An Incomplete Guide to Rollups"):

> Now, it is worth keeping in mind that these figures are overly optimistic for a few reasons. Most importantly, a block would almost never just contain one batch, at the very least because there are and will be multiple rollups. Second, deposits and withdrawals will continue to exist. Third, in the short term usage will be low, and so fixed costs will dominate. But even with these factors taken into account, scalability gains of over 100x are expected to be the norm.
