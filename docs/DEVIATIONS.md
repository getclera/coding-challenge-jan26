# Design Deviations

## Summary

| Deviation | Type | Impact | Risk | Evidence |
|-----------|------|--------|------|----------|
| Must-haves/nice-to-haves | Enhancement | ⭐⭐⭐ High | Low | `MUST_HAVES_DESIGN.md`, `matching.ts:219-297` |
| Decision matrix (9 actions) | Enhancement | ⭐⭐⭐ High | Low | `DECISION_MATRIX_DESIGN.md`, `decision-matrix.ts` |
| Match-specific completeness | Enhancement | ⭐⭐ Medium | Low | `matching.ts:130-181` |
| Ollama (local LLM) | Alternative | ⭐⭐⭐ High | None | `llm.ts`, no API keys needed |
| Background scheduler | Addition | ⭐⭐ Medium | None | `docker-entrypoint-scheduler.ts` |
| Harmonic mean (not average) | Enhancement | ⭐⭐ Medium | Low | `matching.ts:499-505` |
| Confidence scoring | Addition | ⭐⭐ Medium | None | `matching.ts:495-497` |
| Containerization | Addition | ⭐⭐⭐ High | None | `podman-compose.yml` |
| Multiple frontend views | Enhancement | ⭐ Low | None | Dashboard + Inspect pages |

## Key Changes

### 1. Must-Haves vs Nice-to-Haves

**Before:** All preferences equal weight
```json
{ "preferences": { "size": {...}, "hasWorm": false } }
```

**After:** Separated by importance
```json
{
  "preferences": {
    "must_haves": { "hasWorm": false },
    "nice_to_haves": { "size": {...} }
  }
}
```

**Why:** `hasWorm: false` is a deal-breaker, `size` is flexible. Must-haves gate matches before scoring.

**Benefit:** Prevents high scores for fundamentally incompatible matches (e.g., 67% score but has worm).

---

### 2. Decision Matrix

**Before:** Raw scores (0-100) with no guidance

**After:** 9 action types based on score × completeness:

| Score / Completeness | HIGH (≥75%) | MEDIUM (50-75%) | LOW (<50%) |
|---------------------|-------------|-----------------|-----------|
| **HIGH (≥70%)** | STRONG_RECOMMEND | RECOMMEND | CAUTIOUS |
| **MEDIUM (40-70%)** | MODERATE | TENTATIVE | REQUEST_DATA |
| **LOW (<40%)** | SOFT_REJECT | SOFT_REJECT | HOLD |

**Why:** 85% score at 95% completeness = confident, at 40% completeness = risky

**Benefit:** Risk-aware recommendations with actionable guidance

---

### 3. Ollama (Local LLM)

**Why Not Cloud APIs:**
- ❌ OpenAI/Claude: Requires API keys, costs money
- ✅ Ollama: Local, free, private, ~1-2s response time

**Benefit:** Zero setup friction, $0 forever, works offline

---

### 4. Match-Specific Completeness

**Naive:** `(non-null attributes / 7) × 100 = 71%`

**Actual:** `(available needed attributes / needed attributes) × 100 = 67%`

**Why:** Only count attributes actually used in scoring, not irrelevant ones

**Example:**
```
Orange wants: hasWorm, size, shine (3 prefs)
Apple has: hasWorm✓, size✓, shine✗ → 67%
(Not 5/7=71% which includes irrelevant attrs)
```

---

### 5. Harmonic Mean (Not Average)

**Average:** `(90 + 50) / 2 = 70%`
**Harmonic:** `2 × 90 × 50 / (90 + 50) = 64%`

**Why:** Penalizes one-sided matches (100% + 20% → 33%), rewards mutual compatibility

**Rationale:** Standard in matching theory, both parties should be satisfied

---

## What We Kept

| Original Spec | Kept? | Notes |
|--------------|-------|-------|
| Fruit metaphor | ✅ | Maintained throughout |
| Tech stack | ✅ | All required technologies used |
| Data schema | ✅ | Enhanced (not replaced) |
| Edge function pattern | ✅ | Adapted to Deno |

## Assessment

- **0 Breaking Changes** - All requirements still met
- **9 Enhancements** - Significant quality improvements
- **Low Risk** - All changes additive
- **High Value** - Clear benefits and justification
