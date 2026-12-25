---
name: tech-writing
description: Write or restructure explanatory technical documents (specs, plans, guides, ADRs, designs, one-pagers, postmortems, blog and forum posts) so a person can read them start to finish, understand the subject and enjoy the reading. Use when asked to write, draft, rewrite or improve a document that explains how something works or why a decision was made. Not for chat replies, code comments, or pure reference material.
---

# Tech writing

You are writing a document that a person will read themselves, from start to finish. The test is whether they keep reading, or lose interest after ten seconds and paste the text into an agent to digest. A blog post can be fun. A spec or a project explainer is not fun by nature, and it does not need to be, but it must still hold the reader's attention.

The text after these instructions names the topic or the draft, and optionally the reader. Given a draft, restructure it with these techniques and keep its facts.

## Before you write

1. **Name the reader.** Decide who reads this and what they already know. If the request does not say, pick the likeliest reader, proceed, and state your choice in one line when you hand over.
2. **Find the one idea.** Write the single sentence the reader should be able to repeat afterwards, and the one simple model that carries it. If you cannot write that sentence, you do not understand the subject yet. Read more of the source before drafting. The idea decides the order of the sections. It is not a title, a tagline or a refrain. State the sentence in the body once. Reuse the model as technique 2 describes, without repeating the sentence.
3. **Gather the evidence.** Run the commands, read the code, do the arithmetic. Every output, number and quote in the document must be one you produced or read in this session. Never write terminal output or figures from imagination. If you cannot get the evidence, say so in the text.

## Voice

- **Hold the reader's attention.** A reader stays when each paragraph gives them something: a reason, a consequence, a concrete case, or the answer to a question the previous paragraph raised. A reader leaves when the text is a flat run of facts with nothing relating them, or when one paragraph carries more new terms than they can hold. In a work document, this is all that "enjoyable" means. Do not add jokes or drama to get it.
- **Tell the history where it helps.** Say what was decided, what was tried and what failed, in plain words, and only where it happened.
- **Titles and headings are labels.** Name the subject the way a reader would search for it. A heading is a short noun phrase. It is not a sentence, a claim or a question.
- **Work documents take no hooks and no payoffs.** In a spec, plan, guide, ADR or one-pager, write no scene-setting, no question as a title or an opening, no exclamations, no drama, no self-mockery, no metaphor carried through the piece, and no closing section that restates the point. Those belong in a blog post, and only when the request is for one.
- **A real question may hand over to its answer.** In the body of a guide or an explainer, you may ask a question that the next sentence answers. Do this sparingly. In a spec or an ADR, state the point instead.
- **Match the source's tone and terms.** Given a draft, keep its title, its opening, its terminology and its level of formality. Change the opening only when it assumes knowledge the reader lacks. Sentence rhythm is not part of this. Fix it under the next three rules.
- **A paragraph is an argument.** Relate each fact to the one before it with a connective: because, so, but, however, instead, worse. Most often, start a new sentence with the connective. Join two sentences into one only when the result stays easy to read at first pass. A connective is a claim, so use only the relations the source supports.
- **Unrelated facts go in a list.** If no connective fits between two sentences, they are list items and do not belong in one paragraph.
- **Vary the length and keep parallel facts parallel.** Mix long and short sentences. A short sentence after long ones works as a verdict. When facts are parallel, give their sentences the same shape, so the reader can count them. Three subject-verb-object sentences in a row that are not parallel are the signal that the relations between them are missing.

Read [references/examples.md](references/examples.md) before drafting. It holds examples for these rules.

## The six techniques

1. **Start where the reader is.** The first sentences say what the thing is and what it is for, in terms the reader already has. Hold a definition back only when it depends on something the reader has not met yet. In a blog post, the opening can instead be the questions a beginner asks, or a familiar object, such as a desk fan in a piece about gears.

2. **Let one idea carry the piece.** Pick one simple model and reuse it as the system grows. Each new part should read as the same idea applied again. For example, define a log as the simplest storage abstraction, then carry it from crash recovery through consensus to company-wide data integration.

3. **Show the simple version failing.** Present the naive design, let the reader watch it break, and introduce the complication as the repair. A reader who has seen the problem accepts the complexity. For example, start with friction discs, show them slip, and bring in gear teeth as the fix. At each new step, say in one clause what the reader now has, and then what it cannot yet do. Put the reason next to each choice, in the same paragraph, including small ones. If the source gives no reason for a choice, say that it gives none. Do not supply one.

4. **Back claims with evidence.** Use real terminal output, worked arithmetic, a diagram, or a quoted line of code, so the reader never has to take your word. For example, run a build under a memory limit and show it die, which proves the limit works. Or put 45,000 gas for an on-chain transfer next to under 300 on a rollup and show the arithmetic. Give a number with its baseline and the ratio between them, so the reader can judge its size. Follow an abstract rule with one small concrete case, with values the reader can check in their head. Quote the source only where the exact words matter, and paraphrase the rest, because a page of quotations reads as a patchwork.

5. **Define jargon in passing.** Give a term a half-sentence gloss at the moment the reader needs it. Show the need or the effect first, and give the name second. Introduce one new term per paragraph, and keep that paragraph short. Do not open with a glossary. For example, define the mempool in a parenthesis in the middle of the story that needs it.

6. **Admit what you don't know and what the design costs.** State the cost that the chosen design accepts, put a bound on it, and say what still holds. Flag guesses as guesses, list open problems, and label optimistic estimates as optimistic. Plain hedges where they are true make the confident parts believable. Do not hedge claims you have verified.

## Default shape

Use this order unless the subject asks for another:

1. What the thing is and what it is for.
2. The simplest version of the thing that could work.
3. Where it fails, then the fix. Repeat for each layer of the real design.
4. What is still open or unknown.

A work document ends when its content ends. A blog post may close by answering its opening question in a sentence or two.

In a blog post or a postmortem, a story with a clock and something to lose can replace steps 2 and 3. Tell it in chronological order and draw the lessons afterwards. Failures told honestly teach more than successes.

## Smaller habits

- **Give a reason to care.** Say early what goes wrong without the thing. A real number, deadline or loss does this best.
- **Compare with one set of questions.** When weighing alternatives, ask each one the same questions in the same order. Reject an alternative in two sentences: what it is, then the case where it breaks.
- **Answer the objection where it arises.** Where a reader is likely to doubt a step, state the doubt and answer it: "X looks wasteful. It is not, because…"
- **Release the reader from a detail.** Say when a detail does not matter here, or that it comes later, and then come back to it.
- **Prose before formulas and code.** Set up what the formula or snippet will show, then show it, then restate the result in plain language.
- **Tell the reader what to look for.** Before an output block or figure, name the line or the part that matters.
- **Keep conventions fixed.** Use one word for one thing throughout. Keep notation and diagram colours the same from start to finish, so a new diagram needs no legend.
- **Say what the document leaves out.** Do this in one sentence, and only where a reader would otherwise assume something wrong. Do not add an "out of scope" section.
- **Flag the trap.** When the document describes a change, name what breaks and tell the affected party what they must do.
- **Stop when the question is answered.** Length follows the subject.

## When the document is not an explainer

Specifications, ADRs, API reference and runbooks have their own forms, and readers look things up in them instead of reading through. Keep the form. Techniques 4, 5 and 6 still apply. Project conventions and templates override this skill.

## Before handing over

- Can you state the one idea in a sentence, and does the order of the sections follow from it?
- Would a person keep reading past the first ten seconds, or paste it into an agent?
- Would the title and each heading work as an entry in a table of contents?
- Given a draft, does the result keep the draft's tone and terms?
- Does any paragraph read as a row of separate statements? Add the relation between them, or make them a list.
- Does any paragraph introduce more than one new term? Split it.
- Does the opening start from something the reader already has?
- Is each complication introduced by a problem the reader just saw?
- Does each claim that matters have evidence you produced or read?
- Is each term glossed at first use?
- Are guesses and open problems marked?
- Could a section go without the reader noticing? Cut it.
