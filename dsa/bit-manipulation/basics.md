---
title: "Bit Manipulation"
description: "Use binary masks and XOR to find an unpaired value, trace individual bits, and handle signed integers in Python and Java."
difficulty: intermediate
---

Bit manipulation uses operations on individual binary digits to test flags, combine information, or cancel matching values. Interviewers ask about it because a short expression can replace a much larger search when you can prove what happens at every bit position.

## In plain English

Imagine a row of light switches. Each switch is either off, written 0, or on, written 1. A number describes which switches are on. Starting at the right, the switches are worth one, two, four, eight, and so on, doubling each time you move left.

The pattern `101` means the four and one switches are on. Their values add to `4 + 1 = 5`. The pattern `011` means `2 + 1 = 3`. A longer example is `101010`, which represents `32 + 8 + 2 = 42`.

Now imagine a set of instructions that tells you which switches to flip. Applying the same instructions twice restores the original row. If every instruction card appears twice except one, the final lights reveal what that single card did, even if the matching cards were far apart.

## How it works

A **bit** is one binary digit. Bit positions are numbered from the right beginning at zero. The bit at position i contributes `2^i` to a nonnegative binary value when set, meaning its digit is one. In this mathematical expression the caret denotes a power. In Python and Java code the caret means exclusive OR.

A **bitwise** operation applies a rule independently at each position. AND returns one when both inputs are one. OR returns one when at least one is one. Exclusive OR, abbreviated XOR, returns one when exactly one is one. NOT flips each bit in a single input.

| A | B | A AND B | A OR B | A XOR B | NOT A |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 | 1 |
| 0 | 1 | 0 | 1 | 1 | 1 |
| 1 | 0 | 0 | 1 | 1 | 0 |
| 1 | 1 | 1 | 1 | 0 | 0 |

Apply those rules to the two three-bit numbers above. Each column works independently, with no carrying from the next column.

```text
       101    5
       011    3
       ---
AND    001    1
OR     111    4 + 2 + 1 = 7
XOR    110    4 + 2 = 6
```

### Work with a single switch

A **mask** is a pattern selecting the positions you want to affect. The expression `1 << i` shifts a single one left by i places. For i equal to two it creates `100` in binary, worth four. Let m be that mask.

- Test the position with `(x & m) != 0`. All other bits are forced to zero.
- Set it with `x | m`. OR with zero leaves every unselected position alone.
- Toggle it with `x ^ m`. XOR with one flips the selected position.
- Clear it with `x & ~m`. The complemented mask has zero only at the selected position within the working width.

### Why pairs disappear

The truth table gives `x ^ x = 0` and `x ^ 0 = x`. XOR is **commutative**, meaning inputs can change order, and **associative**, meaning grouping can change. To see both, focus on a single bit. The final switch is on exactly when an odd number of inputs have a one there. This property, called **parity**, depends only on the count.

Our loop **invariant** is that after each input the accumulator holds the XOR of every value read so far. Equal occurrences cancel in pairs, leaving the XOR of values with odd counts. Under the promise that exactly one value occurs once and all others twice, the final result is that single value.

### How to spot it

- “Every value appears twice except one” suggests cancellation by XOR.
- “Toggle a flag without disturbing other flags” suggests a one-bit mask.
- “Check whether a positive number is a power of two” suggests counting or removing set bits.
- “Use constant additional space” makes a single accumulator attractive when the frequency promise supports it.

## Worked example

Find the unpaired number in `[4, 1, 2, 1, 2]`. Three bits are enough for these nonnegative values. Start with zero because XOR with zero changes nothing.

| Input | Binary input | Previous accumulator | New accumulator | Decimal |
| --- | --- | --- | --- | --- |
| Start | None | None | 000 | 0 |
| 4 | 100 | 000 | 100 | 4 |
| 1 | 001 | 100 | 101 | 4 + 1 = 5 |
| 2 | 010 | 101 | 111 | 4 + 2 + 1 = 7 |
| 1 | 001 | 111 | 110 | 4 + 2 = 6 |
| 2 | 010 | 110 | 100 | 4 |

The lowest switch toggles twice because 1 occurs twice. The next switch toggles twice because 2 occurs twice. The four switch toggles once. Rearranging the expression gives `4 ^ (1 ^ 1) ^ (2 ^ 2) = 4 ^ 0 ^ 0 = 4`.

> [!WARNING]
> XOR cannot verify the frequency promise. On `[1, 2]` it returns `01 ^ 10 = 11`, which is 3, absent from the input. If the contract is uncertain, count frequencies explicitly.

## Code

Assume a nonempty sequence of signed integers fitting a Java int and exactly one singleton among pairs. Brute force counts matches for each candidate in O(n²) worst-case time and O(1) extra space. The optimized method accumulates XOR in one pass. Both examples include a negative singleton to show that cancellation works independently of sign.

### Python

```python
def brute(values):
    for x in values:
        count = 0
        for y in values:
            if x == y:
                count += 1
        if count == 1:
            return x
    raise ValueError("missing singleton")


def single(values):
    answer = 0
    for x in values:
        answer ^= x
    return answer


if __name__ == "__main__":
    for a in ([4, 1, 2, 1, 2], [3, -7, 3]):
        print(brute(a), single(a))
    # 4 4
    # -7 -7
```

### Java

```java
public class Main {
    static int brute(int[] values) {
        for (int x : values) {
            int count = 0;
            for (int y : values)
                if (x == y) count++;
            if (count == 1) return x;
        }
        throw new IllegalArgumentException("missing singleton");
    }

    static int single(int[] values) {
        int answer = 0;
        for (int x : values) answer ^= x;
        return answer;
    }

    public static void main(String[] args) {
        int[][] examples = {{4, 1, 2, 1, 2}, {3, -7, 3}};
        for (int[] a : examples)
            System.out.println(brute(a) + " " + single(a));
        // 4 4
        // -7 -7
    }
}
```

The assignment `answer ^= x` is shorthand here for replacing the accumulator with `answer ^ x`. Starting at zero works even when the singleton itself is zero. The negative example leaves minus seven after the two copies of three cancel. Neither procedure needs a special branch for a negative number.

## Complexity

| Method | Time under fixed-width operations | Extra space |
| --- | --- | --- |
| Count each candidate by scanning | O(n²) | O(1) |
| Frequency table with hashing | O(n) expected | O(n) |
| XOR accumulator | O(n) | O(1) |

The brute method can inspect n entries for each of n candidates when the singleton comes last. The XOR method performs exactly one update per entry. It must account for each value because changing an unseen singleton could change the result. The frequency table assumes average constant-time updates and also supports checking counts.

The constant-space claim means a fixed number of machine words. Python integers can grow beyond one word. For integers requiring up to b bits, a straightforward upper bound for the XOR scan is O(nb) bit work and O(b) bits of accumulator storage.

## Common mistakes

- Using logical operators combines truth values or short-circuits evaluation. Use bitwise operators for individual positions.
- Comparing a masked value to one fails for higher positions. Test it against zero.
- Using XOR to set a flag can turn an existing one off. Use OR for setting.
- Forgetting the positive check in a power-of-two test lets zero pass. Require `x > 0` first.
- Assuming a left shift always doubles a signed value ignores overflow. State the working width and check what fits.
- Applying pair cancellation to triplicates leaves one copy of every triple. Count each bit modulo three instead.

## Go deeper

### Width, complement, and signed shifts

In a fixed-width **two's complement** representation, the highest position has negative weight while the lower positions keep their positive weights. For four bits the weights are minus eight, four, two, and one. The pattern `1101` represents `-8 + 4 + 1 = -3`. Start from positive three, `0011`, invert to `1100`, then add one to get `1101`. The calculation keeps only four bits.

Java int operations use 32-bit values. A left shift can discard high bits. The signed right shift `>>` copies the sign bit into vacated positions, while `>>>` fills them with zeros. So `-8 >> 1` is `-4`, an arithmetic shift that keeps the sign, while `-8 >>> 1` is `2147483644`, a logical shift that treats the pattern as unsigned. Java uses only the low five bits of an int shift distance, so shifting an int by 32 acts like shifting by zero because `32 & 31 = 0`. Validate indices before building masks.

Python bitwise operations behave as though negative integers have infinitely many leading ones. For a finite-width complement, mask the result. With four bits the mask is `(1 << 4) - 1 = 16 - 1 = 15`. Complementing five within that width yields `1010`, or `8 + 2 = 10`. For a logical right shift of a negative Python integer, first mask to the intended width, then shift the nonnegative result.

### Remove one set bit

For positive x, subtracting one changes its lowest one to zero and turns the trailing zeros into ones. Higher bits stay fixed. AND with the original therefore clears exactly that lowest one. For twelve, `1100 & 1011 = 1000`. Repeating with eight gives `1000 & 0111 = 0000`. Two iterations reveal two set bits. A positive power of two reaches zero in one iteration, which gives the standard test `x > 0 && (x & (x - 1)) == 0` in Java, or `x > 0 and x & (x - 1) == 0` in Python.

### Variations

- **Two singletons among pairs** XOR everything, choose a bit set in that result, and XOR the two groups separately.
- **One singleton among triples** sum each fixed-width bit column modulo three and decode the resulting signed pattern.
- **Missing number from zero through n** XOR the expected range with all present values to cancel matches.
- **Range AND for nonnegative integers** retain the common leading bits of the endpoints and zero the variable suffix.

## Interview questions

**Q: Why does XOR work when pairs are separated?**

Each column records parity, so the order of toggles cannot affect its final value.

**Q: Can the unique number be zero?**

Yes. Every other pair cancels and the remaining zero is the correct answer.

**Q: How do you test whether an integer is even?**

Check `(x & 1) == 0` because only the lowest bit contributes an odd weight.

**Q: Why does a positive power of two have one set bit?**

Its value is exactly the weight of one position. Any additional set position would increase the value.

**Q: What is the difference between setting and toggling twice?**

Setting twice leaves a bit on. Toggling twice returns it to the initial state.

**Q: Why can counting set bits by repeated clearing fail on negative Python integers?**

Their conceptual leading ones never run out. Mask to a finite width before clearing bits.

## Practice

- [N-Queens](/dsa/recursion-backtracking/n-queens) uses masks to track unavailable columns.
- [Subsets and permutations](/dsa/recursion-backtracking/subsets-permutations) connects one yes-or-no decision per item to one bit per item.
- [Debug bit operations](/debug) using zero, a negative number, and a high bit.

## Key takeaways

- A mask selects the positions an operation can change.
- XOR keeps parity independently in each column.
- Pair cancellation depends on a precise input guarantee.
- Specify width and signedness before interpreting shifts and complements.
