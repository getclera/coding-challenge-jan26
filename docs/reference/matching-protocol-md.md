# Two-Sided Matching Framework

> Protocol of design decisions, methods, and examples  
> Groups: A ↔ B · Open Attribute Sets · Soft Scoring · Confidence-Aware

---

## 1. Problem Definition

We have two groups, **A** and **B**. Each person has:

- **Attributes** — what they *are* (skills, age, location, …)
- **Preferences** — what they *want* in a match from the other group

Both sets are **open** — new attributes and preferences can appear at any time without breaking the system. The goal is to find the best match for a given person.

### Example Persons

| Person | Group | Attributes | Preferences |
|--------|-------|------------|-------------|
| Alice  | A     | Framework: FastAPI, Exp: 5yr, Remote: true | Framework ≈ FastAPI, Exp ≥ 4yr, Remote: true |
| Bob    | B     | Framework: Django, Exp: 6yr, Remote: true  | Framework ≈ Django, Exp: 3–7yr |
| Carol  | B     | Framework: React, Exp: 3yr, Remote: false  | Framework ≈ Node, Exp ≥ 2yr |

---

## 2. Attribute Normalization

All attributes are normalized to **[0, 1]** before scoring to make them comparable.

| Type        | Method                          | Example                          |
|-------------|---------------------------------|----------------------------------|
| Numerical   | Min-max or z-score              | Exp 6yr → (6−0)/(10−0) = 0.6    |
| Categorical | Embedding vector (cosine space) | 'FastAPI' → [0.12, 0.87, …]     |
| Boolean     | 0 or 1 directly                 | Remote: true → 1.0               |

Attributes are stored as **key-value maps** (JSON/dicts), not fixed columns — new attributes never break the system.

```python
# Alice's attributes (open dict)
{
  "framework": "FastAPI",
  "experience_years": 5,
  "remote": True,
  "speaks_german": True   # new attribute — no schema change needed
}
```

---

## 3. Preference Evaluation & Soft Scoring

Each preference is evaluated against the target's attribute, producing a score in **[0, 1]**. Hard thresholds are avoided — soft falloffs are used instead.

### Numerical Preference (threshold)

Alice prefers *experience ≥ 4yr*. Bob has 6yr, Carol has 3yr.

```python
# Soft sigmoid above threshold
score = sigmoid(k * (value - threshold))
# Bob:   sigmoid(2 * (6 - 4)) ≈ 0.98  ✓ well above threshold
# Carol: sigmoid(2 * (3 - 4)) ≈ 0.27  ✗ below threshold, soft penalty
```

### Range Preference

Bob prefers *experience 3–7yr*. Alice has 5yr.

```python
def range_score(value, lo, hi, softness=1.5):
    if lo <= value <= hi:
        return 1.0
    dist = min(abs(value - lo), abs(value - hi))
    return max(0, 1 - (dist / softness) ** 2)

# Alice (5yr): inside [3,7] → 1.0
# Person with 8yr: dist=1 → 1 - (1/1.5)² ≈ 0.56  (soft penalty)
```

### Boolean Preference

```python
score = 1.0 if pref == attr else 0.0
# Bob (remote: true):   1.0 ✓
# Carol (remote: false): 0.0 ✗
```

---

## 4. Categorical Soft Matching

Categories are **not binary**. FastAPI and Django share far more than FastAPI and Excel. Three approaches, ordered by power:

### A. Embedding-Based (recommended)

Map each value to a dense vector and use cosine similarity as the match score.

| Preference | Attribute | Similarity | Rationale                            |
|------------|-----------|------------|--------------------------------------|
| FastAPI    | FastAPI   | 1.00       | Exact match                          |
| FastAPI    | Django    | 0.78       | Both Python web frameworks           |
| FastAPI    | Flask     | 0.82       | Both lightweight Python              |
| FastAPI    | Express   | 0.55       | Both web frameworks, different lang  |
| FastAPI    | React     | 0.31       | Both software, frontend vs backend   |
| FastAPI    | Excel     | 0.04       | Essentially unrelated                |

### B. Taxonomy-Based (Wu-Palmer)

Compute similarity from tree distance using the Lowest Common Ancestor (LCA).

```
Web Frameworks
├── Python
│   ├── FastAPI       depth: 3
│   ├── Django        depth: 3
│   └── Flask         depth: 3
└── JavaScript
    ├── Express       depth: 3
    └── Nest.js       depth: 3

sim(A, B) = 2 * depth(LCA) / (depth(A) + depth(B))

# FastAPI vs Django: LCA = "Python", depth=2  →  sim = 2*2/(3+3) = 0.67
# FastAPI vs Express: LCA = "Web Frameworks", depth=1  →  sim = 2*1/(3+3) = 0.33
```

### C. Practical Pipeline

```python
def categorical_match(pref, attr, cache, embed_fn):
    if pref == attr:
        return 1.0                            # exact match, skip work
    key = (pref, attr)
    if key in cache:
        return cache[key]                     # reuse prior computation
    score = cosine_similarity(embed_fn(pref), embed_fn(attr))
    score = taxonomy_clamp(score, pref, attr) # domain overrides
    cache[key] = score
    return score
```

---

## 5. Confidence Modelling

Every match produces a **(score, confidence)** pair. The same score means very different things depending on how reliable it is.

### Sources of Uncertainty

| Source | Confidence Estimate | Example |
|--------|--------------------|---------| 
| Exact categorical match | 1.0 | FastAPI == FastAPI |
| Embedding at extreme (≥0.9 or ≤0.1) | High | Cosine 0.04 → confident mismatch |
| Embedding near midpoint (~0.5) | Low | `1 − 4*(score−0.5)²` |
| LCA high in taxonomy | Low | `depth(LCA) / max_depth` |
| Missing attribute | 0.0 | Key absent → score=0.5, conf=0.0 |
| Inside numerical range | High | Value well within [lo, hi] |

### Example: Alice → Bob Breakdown

| Attribute | Score | Confidence | Note |
|-----------|-------|------------|------|
| Framework (FastAPI vs Django) | 0.78 | 0.71 | Embedding similarity |
| Experience (6yr vs ≥4yr) | 0.98 | 0.95 | Well above threshold |
| Remote (true vs true) | 1.00 | 1.00 | Exact boolean match |
| speaks_german (missing on Bob) | 0.50 | 0.00 | No signal |

### Confidence-Weighted Aggregation

```python
score(A→B)    = Σ(w_i * c_i * match_i) / Σ(w_i * c_i)
overall_conf  = Σ(w_i * c_i) / Σ(w_i)

# Alice→Bob example:
# framework:  w=0.4, c=0.71, match=0.78  →  0.222
# experience: w=0.4, c=0.95, match=0.98  →  0.372
# remote:     w=0.2, c=1.00, match=1.00  →  0.200
#
# score(Alice→Bob) = (0.222+0.372+0.200) / (0.284+0.380+0.200) ≈ 0.964
# overall_conf     ≈ 0.864 / 1.0 ≈ 0.82
```

### Interpreting the Output

| Score | Confidence | Meaning |
|-------|------------|---------|
| 0.96  | 0.82       | Strong match, reliable signal — act on it |
| 0.85  | 0.38       | Looks good but data is sparse — verify manually |
| 0.50  | 0.05       | We essentially don't know — too many missing attributes |
| 0.22  | 0.91       | Confident poor match — safely deprioritize |

---

## 6. Bidirectional Compatibility & Final Matching

Matching is two-sided — both persons must be a good fit for each other.

```python
score(Alice → Bob)  = 0.964   # how well Bob satisfies Alice's preferences
score(Bob → Alice)  = 0.881   # how well Alice satisfies Bob's preferences

# Harmonic mean — penalizes asymmetry
compat(Alice, Bob) = 2 * (0.964 * 0.881) / (0.964 + 0.881) ≈ 0.921

# vs Alice → Carol
score(Alice → Carol) = 0.29   # Carol uses React, is not remote
compat(Alice, Carol) ≈ 0.31
```

### Aggregation Function Choices

| Function       | Behavior                   | Use When                              |
|----------------|----------------------------|---------------------------------------|
| Harmonic mean  | Penalizes asymmetry        | Mutual fit matters equally            |
| Geometric mean | Softer asymmetry penalty   | Slight tolerance for one-sided fit    |
| Min            | Weakest link dominates     | Both sides must be satisfied          |
| Weighted avg   | One side can dominate      | One group's preferences matter more   |

### Final Assignment Algorithms

| Scenario                  | Algorithm                              |
|---------------------------|----------------------------------------|
| Best match for one person | Sort all candidates by compat, return top-k |
| 1-to-1 global optimal     | Hungarian algorithm                    |
| Stable matching           | Gale-Shapley                           |
| 1-to-many / many-to-many  | Integer linear program or greedy ranking |

---

## 7. Full Pipeline Summary

```python
for b in group_B:
    scores, confs = [], []
    for p_i in a.preferences:
        attr = b.attributes.get(p_i.key)

        if attr is None:
            match, conf = 0.5, 0.0           # missing → neutral, zero confidence

        elif p_i.type == "numerical_threshold":
            match = sigmoid(k * (attr - p_i.threshold))
            conf  = abs(match - 0.5) * 2     # high near 0 or 1

        elif p_i.type == "range":
            match = range_score(attr, p_i.lo, p_i.hi)
            conf  = match                    # score itself reflects certainty

        elif p_i.type == "categorical":
            match = categorical_match(p_i.value, attr, cache, embed_fn)
            conf  = 1 - 4 * (match - 0.5) ** 2  # dips near midpoint

        elif p_i.type == "boolean":
            match = 1.0 if p_i.value == attr else 0.0
            conf  = 1.0

        scores.append(p_i.weight * conf * match)
        confs.append(p_i.weight * conf)

    score_a_to_b      = sum(scores) / sum(confs)
    confidence_a_to_b = sum(confs) / sum(p.weight for p in a.preferences)

# Repeat from b's perspective → score_b_to_a
# Combine → compat(a, b) = harmonic_mean(score_a_to_b, score_b_to_a)
# Rank all candidates by compat, surface results with confidence
```
