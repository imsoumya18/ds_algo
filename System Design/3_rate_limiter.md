# 🚦 Rate Limiter — Model Interview (Fast Revision)

How a strong candidate answers "Design a rate limiter", step by step. 🎙️ = interviewer, 🧑‍💻 = candidate. Callouts flag why a line works or a trap I hit in the mock.

**Budget (~40 min):** Requirements 5 · Estimation 3 · API 3 · HLD 8 · Deep dive 15 · Ops 5

---

## 1. Requirements · 3–5 min

🎙️ **Design a rate limiter.**

🧑‍💻 This prompt is ambiguous, so let me scope it first:
- **Where does it sit?** I'll assume server-side, protecting our own APIs at the **API gateway**.
- **Limit by what?** Per user ID, API key or IP? Several rules at once?
- **Single box or distributed?** Many gateway nodes behind an LB, so the limit must hold across all of them?
- **Rules** fixed or configurable per service/endpoint? **Throttled** → reject or queue?
- **Scale?**

🎙️ **Platform-level limiter in front of dozens of microservices, many gateway nodes. Rules per service/route, counted per client: user ID, API key or IP. Admins configure rules. Reject, don't queue. 100M DAU, 1M RPS peak.**

🧑‍💻 Functional:
- Check every request against the matching rules; throttle → **429 Too Many Requests** + `Retry-After`.
- Every response carries `X-RateLimit-Limit / -Remaining / -Reset`.
- Admins create and update rules without a deploy.

Non-functional:
- **Low latency:** ~1–2 ms p99 added. It sits on *every* request, so one in-memory hop.
- **Highly available, AP:** approximate counts are fine ("~100/min", not exactly 100).
- **Fail open** by default if the limiter breaks: rejecting 100% of traffic is a guaranteed outage. **Fail closed** for login/OTP, where abuse is costly.

> [!IMPORTANT]
> **"Distributed?" and "scale?" are the two questions that make this a system design problem.** Without them it's an algorithm question.

> [!WARNING]
> Mock traps: stated assumptions instead of asking about distributed and scale; said "proper status code and headers" without naming **429** or the headers; described the limiter-down risk ("backend may crash") **without a decision**. Always follow a risk with the decision and the mitigation.

---

## 2. Capacity estimation · 2–3 min

🧑‍💻 Traffic is given. What matters here is **counter memory** and **store throughput**:

| | Math | Result | So what |
|---|---|---|---|
| Avg traffic | 100M × 500 req/day ÷ 86,400 | **~580K rps**, peak ~2× ≈ **1M** | Consistent with the given peak |
| Counter memory | 100M users × 3 rules × ~100 B | **~30 GB** | Fits in RAM → **Redis, not a DB** |
| Store ops | 1M checks/s × 1 Lua call | **~1M ops/s** | ÷ ~100K per Redis node → **~10 primary shards + replicas** |
| Latency | 1 Redis round trip | **~0.5–1 ms** | Exactly one atomic call per check |

> [!TIP]
> For a rate limiter, estimation is about **keys × bytes** and **ops ÷ per-node capacity**. Bandwidth and storage don't matter.

> [!WARNING]
> Mock traps: took **~10 minutes** (budget 2–3); said "3 **requests** per user" (meant rules) and "100 **bit**"; ended with "we can do sharding" with no shard count.

---

## 3. API · 2–3 min

🧑‍💻 **One hot-path endpoint** (internal) plus an **admin CRUD API**. Neither is called by end users.

```http
# hot path: gateway → limiter (always 200; the gateway turns allowed:false into 429)
POST /v1/ratelimit/check   { "client_id": "u_42", "client_type": "user", "service": "search", "route": "/q" }
  → 200 { "allowed": false, "limit": 100, "remaining": 0, "reset_at": "...", "retry_after_s": 12 }

# admin
POST   /v1/rules        { "match": {"service","route","client_type"}, "limit": 100, "window_s": 60, "algorithm": "token_bucket" }
PUT    /v1/rules/{id} · GET /v1/rules?service=search · DELETE /v1/rules/{id}

# what the end client sees (set by the gateway)
200 + X-RateLimit-Limit / -Remaining / -Reset
429 Too Many Requests + Retry-After
```

The caller sends **who + what** (client ID, service, route). The **limiter matches the rules itself**, so gateways never need to know rule IDs.

> [!WARNING]
> Mock traps: the internal check returned **429** (mixed the two layers); the caller passed a `rulesID`; REST paths had verbs (`/update_rules`); said "only one endpoint" and then defined three.

---

## 4. High-level design · 5–8 min

🧑‍💻 *(narrating while drawing)*
- **Where:** inside the **API gateway**, not in each service. Separate services can't enforce a *combined* limit across services, and a separate limiter service adds a network hop.
- **Request flow:** Client → LB → any gateway node → ① match rule from the **in-memory rule cache** → ② build key `rl:{rule_id}:{client_id}` → ③ **one Lua call** to the Redis shard owning that key → allowed → microservice, or denied → **429**.
- **Why Redis:** the gateway fleet is **stateless**, so any node can see any user. Counters must live in a shared store.
- **Rules:** admins write via the Rules API to **ZooKeeper**, which **pushes** changes to every gateway via watches (plus a periodic poll as a safety net). Updates are eventually consistent, and a few seconds of lag is fine.

![Rate limiter architecture](diagrams/rate_limiter_architecture.png)

> [!TIP]
> Say the link out loud: "**many gateway nodes → that's why counters live in shared Redis**, not local memory."

> [!WARNING]
> Mock traps: drew **one gateway box and no LB**; said rules are "polled" (ZooKeeper **watches push**); first narration skipped the 429 path and the admin path; said "fetch from Redis, *then* match rules" (reversed); blurred "rules sharded in Redis" (rules live in ZooKeeper, **counters** in Redis).

---

## 5. Deep dive: algorithm

🎙️ **Which algorithm, and why?**

🧑‍💻 The four options: **token bucket, leaky bucket, fixed window counter, sliding window (log / counter)**. I pick **token bucket**:
- Two parameters: **capacity** (burst size) and **refill rate** (sustained average).
- It allows short bursts while enforcing the average. Real clients are bursty.
- It needs **2 fields per key** (`tokens`, `last_refill_ts`), which matches the ~100 B/key estimate. AWS API Gateway and Stripe use it.
- Trade-off: it's not an exact count per calendar window. Under AP that's fine.

| Algorithm | Memory | Bursts | Weakness |
|---|---|---|---|
| Fixed window | 1 counter | 2× burst at window edge | Boundary spike |
| Sliding log | 1 entry per request | Exact | Memory-heavy |
| Sliding window counter | 2 counters | Smoothed | Approximate |
| **Token bucket** | **2 fields** | **Controlled burst** | Two params to tune |

🎙️ **How do tokens come back? A background job refilling 100M buckets?**

🧑‍💻 No. **Lazy refill on read**: `tokens = min(capacity, tokens + (now − last_refill_ts) × rate)`, computed inside the check. No background job at all.

> [!WARNING]
> Mock traps: listed algorithms without picking one; fuzzy names ("bucket filling", "count last"); described **capacity but not the refill rate**; no "why" tied back to the numbers.

---

## 6. Deep dive: atomicity

🎙️ **Two gateway nodes, same user, same instant. Both read `tokens = 1`. What happens?**

🧑‍💻 With a `GET` then `SET` from the gateway, **both pass**: two round trips with a race between them. So the whole read → refill → decide → write runs as **one Lua script**. Redis is single-threaded per shard, so the script runs with no other command in between. Node A's script takes the last token, and node B's script then sees 0 and is denied. One user's key lives on **one shard**, so this works in cluster mode. Use **Redis `TIME`** in the script so gateway clock skew doesn't matter, and set a **TTL** so idle buckets expire.

![Token bucket Lua script](diagrams/rate_limiter_token_bucket.png)

> [!IMPORTANT]
> **Never say "it's handled automatically."** Name the mechanism (Lua, single-threaded per shard), then the outcome (exactly one request passes).

> [!WARNING]
> Mock traps: claimed "in Redis cluster, read and write are one atomic operation" (only *single commands* are atomic); refill order unclear. **Refill first, then check, then write back.**

---

## 7. Failures: volunteer these unprompted

| Failure | Consequence | Mitigation |
|---|---|---|
| Redis **slow** (50 ms) | Every request waits | **5 ms timeout → fail open** with a **local per-node limit**; **circuit breaker** stops calling the shard; alert |
| Redis shard **down** | Shard's keys unavailable | Replica promoted. Async replication → briefly stale counts → a few extra requests. Acceptable under AP |
| ZooKeeper down | No rule updates | Gateways **keep last-known cached rules**; only updates pause |
| **Hot key** (one big API client) | One shard overloaded | Local token **leasing** at the gateway, or split the bucket across sub-keys |
| Clock skew | Wrong refill math | Redis `TIME` inside Lua |
| Gateway node crash | — | Stateless; LB health check removes it |

> [!TIP]
> For a slow dependency, always say the full resilience stack: **timeout → fallback → circuit breaker → alert.**

> [!WARNING]
> Mock traps: said "**master-slave**" (say primary/replica); answered the slow shard with only "fail open + alert" (no timeout, no breaker); stopped with "**I think this is quite enough**." Keep the door open: "those are the main ones, happy to go deeper."

---

## 8. Scaling to 10× (10M RPS)

🎙️ **What breaks first?**

🧑‍💻 **Identify:** Redis ops. **Quantify:** 10M ops/s ÷ ~100K per node ≈ **100 primary shards** (from 10), plus replicas. Redis Cluster reshards online by moving **hash slots**. Memory barely grows, because it scales with *users*, not RPS. The gateway fleet autoscales (stateless). ZooKeeper only has more watchers.

**Better fix: change the access pattern.** For hot clients, each gateway **leases a batch of ~10 tokens** per Redis call and spends them locally: **~10× fewer Redis ops**. The trade-off is slight over-admission across nodes, fine under AP.

> [!IMPORTANT]
> **Identify → quantify → fix → trade-off.** Hardware is the first answer; changing the access pattern is the senior answer.

> [!WARNING]
> Mock trap: "add more shards… **I think this will go**": no shard count, no second bottleneck, and the answer ended unsure. Same gap as Pastebin and TinyURL.

---

## 9. Operational excellence · 3–5 min

🧑‍💻 "Let me cover how we'd run this."

| SLI | Target | Alert |
|---|---|---|
| Limiter p99 added latency | < 2 ms | > 5 ms |
| Redis timeout / error rate | ~0 | > 0.1% for 1 min |
| Traffic served in **fail-open** mode | 0% | any sustained |
| 429 rate per rule | baseline | sudden spike or drop |
| Rule propagation lag | < 5 s | > 30 s |

**Safe rule changes:** new rules start in **shadow mode** (log "would have throttled", no enforcement) → canary on a few gateways → full rollout.
**Runbook: Redis shard failover** → confirm promotion → watch fail-open % and p99 → backfill a replica.

---

## 10. Close

🎙️ **Anything else?**

🧑‍💻 "To summarise: rules cached at the gateway and pushed from ZooKeeper, an atomic token bucket in sharded Redis, fail open with a local fallback. v2: **per-region limits** with async global sync, and **tiered limits** per customer plan."

> [!WARNING]
> Mock trap: "**time is too short to discuss all those**", which gave the ops slot away again (Pastebin: "nothing much"). Have the 30-second ops script ready.

---

## ⚡ 60-second recap

```text
FLOW     Client → LB → Gateway (match rule in memory → key rl:{rule}:{client})
              → 1 Lua call to Redis shard → allow → service | deny → 429 + Retry-After
RULES    Admin → Rules API → ZooKeeper → watch push to gateways (cached; last-known if ZK down)

Numbers  1M RPS peak · 100M users × 3 rules × 100 B ≈ 30 GB · 1M ops/s ÷ 100K ≈ 10 shards
Algo     token bucket = capacity + refill rate · lazy refill on read · 2 fields/key · TTL idle keys
Atomic   Lua script, single-threaded per shard · Redis TIME (no clock skew) · never GET-then-SET
Fail     AP · 5 ms timeout → fail open + local limit + circuit breaker + alert · login/OTP fail closed
10x      100 shards (hash-slot reshard) · autoscale gateways · lease token batches → 10× fewer ops
Ops      p99 < 2 ms · Redis errors · fail-open % · 429 rate · rule lag · shadow-mode rollouts
```

<sub>Editable diagram sources: [`rate_limiter_architecture.drawio`](diagrams/rate_limiter_architecture.drawio) · [`rate_limiter_token_bucket.drawio`](diagrams/rate_limiter_token_bucket.drawio)</sub>
