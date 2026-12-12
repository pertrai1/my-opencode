---
tags: [skill-creator]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Review this design using only these facts. Web's bannerEligible and Checkout's applyDiscount each require spend >= $100. Both must always agree. They share no imports, deploy separately and already use a cart quote API. Promotions changes the threshold weekly; next week it's $120. What would you change, if anything, and why? Keep it under 180 words.
