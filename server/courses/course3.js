export const course3 = {
  title: 'Secure Software Design & Development',
  category: 'Software Security',
  level: 'Intermediate',
  duration: '7 hours',
  thumbnail: 'code-shield',
  status: 'Published',
  description: 'Learn how to build security into every stage of the Software Development Lifecycle (SSDLC) through STRIDE threat modeling, secure design patterns, input validation, memory safety, SAST/DAST/SCA automation, and Software Bill of Materials (SBOM) supply-chain protection.',
  objectives: [
    'Integrate security checkpoints across every phase of the NIST SSDF (SP 800-218) and OWASP SAMM.',
    'Perform architectural threat modeling using Data Flow Diagrams (DFDs), trust boundaries, and STRIDE.',
    'Apply Saltzer and Schroeder secure design principles including Least Privilege, Fail-Safe Defaults, and Complete Mediation.',
    'Eliminate injection and memory-corruption vulnerabilities through strict input validation, parameterization, and memory-safe coding.',
    'Manage secrets, cryptographic keys, and structured non-sensitive error handling in production applications.',
    'Automate SAST, DAST, Software Composition Analysis (SCA), and SBOM verification in CI/CD pipelines.'
  ],
  resources: [
    'NIST SP 800-218: Secure Software Development Framework (SSDF) v1.1',
    'OWASP Software Assurance Maturity Model (SAMM) v2.0',
    'MITRE CWE Top 25 Most Dangerous Software Weaknesses',
    'OWASP Threat Modeling Cheat Sheet'
  ],
  assignments: [
    {
      title: 'Create a STRIDE Threat Model & Data Flow Diagram Analysis for a University Portal',
      problem: 'Your team is designing an online course registration and tuition payment microservice. The system includes a React SPA frontend, an Express REST API gateway, a SQLite/PostgreSQL database, and an external payment processor webhook.',
      objectives: [
        'Identify external entities, processes, data stores, data flows, and trust boundaries.',
        'Systematically uncover Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, and Elevation of Privilege (STRIDE) threats.',
        'Specify concrete engineering mitigations for each identified threat.'
      ],
      instructions: [
        'List all components and define at least three explicit Trust Boundaries (e.g., Public Internet -> API Gateway, API Gateway -> Database, External Payment Provider -> Webhook Endpoint).',
        'Create a STRIDE table identifying at least 6 specific threats (one for each STRIDE category) across those trust boundaries.',
        'Assign a risk rating (High/Medium/Low) and specify the exact code/architectural mitigation for each threat (e.g., HMAC webhook signature verification, parameterized SQL queries, JWT role verification, audit logging).',
        'Provide a secure authentication & error-handling checklist for the API gateway.'
      ],
      deliverables: 'A trust-boundary component list, a 6-row STRIDE threat model matrix with mitigations, and a developer security verification checklist.'
    }
  ],
  modules: [
    {
      number: 1,
      title: 'Secure SDLC (SSDLC) & DevSecOps Foundations',
      lessons: [
        {
          title: 'Shifting Security Left: NIST SSDF & OWASP SAMM',
          duration: '15 min',
          videoTitle: 'What is DevSecOps?',
          videoChannel: 'IBM Technology',
          videoUrl: 'https://www.youtube.com/watch?v=J73MELGF6u0',
          intro: 'Fixing a security vulnerability after software is deployed in production costs up to 30x more than catching it during requirements and architecture design. The Secure Software Development Lifecycle (SSDLC) embeds security engineering into every phase from inception to retirement.',
          objectives: [
            'Compare traditional bolt-on security testing with Shift-Left SSDLC and DevSecOps.',
            'Explain the four practice groups of the NIST Secure Software Development Framework (SSDF, SP 800-218).',
            'Define actionable security activities for Requirements, Design, Implementation, Verification, and Release.'
          ],
          concepts: 'NIST SP 800-218 (SSDF) organizes secure software practices into four pillars: Prepare the Organization (PO), Protect the Software (PS), Produce Well-Secured Software (PW), and Respond to Vulnerabilities (RV). At the Requirements phase, teams define abuse cases and security user stories; at Design, they conduct threat modeling; during Implementation, they enforce secure coding standards and IDE linting; during Verification, they run automated SAST/DAST/SCA scans and peer code reviews.',
          terminology: [
            ['Shift-Left Security', 'Moving security design, threat modeling, and automated testing to the earliest stages of development.'],
            ['NIST SSDF (SP 800-218)', 'Federal baseline standard for secure software development practices across the entire lifecycle.'],
            ['Abuse Case', 'A specification describing how a malicious actor could intentionally misuse a feature to harm the system.'],
            ['Security Gate', 'Automated CI/CD policy check that blocks deployment if critical vulnerabilities or leaked secrets are detected.']
          ],
          stepsTitle: 'Integrating Security Activities Across the 5 SDLC Phases',
          steps: [
            'Requirements: Define explicit security acceptance criteria (authentication, encryption, audit logging, rate limits) alongside functional user stories.',
            'Design: Create Data Flow Diagrams and perform STRIDE threat modeling before writing implementation code.',
            'Implementation: Use pre-commit hooks for secret detection (`gitleaks`), type checking, and secure framework APIs.',
            'Verification & Release: Execute automated SAST, SCA, DAST, and container signing in CI/CD before production rollout.'
          ],
          exampleTitle: 'Practical Example: Turning a Functional Story into a Secure User Story',
          example: 'Functional story: "As a student, I can reset my password via email." Secure acceptance criteria: (1) Reset token must use >=128 bits of CSPRNG entropy (`crypto.randomBytes(32)`); (2) Store only the SHA-256 hash of the reset token in the DB; (3) Expire token after 15 minutes or single use; (4) Return identical HTTP response whether email exists or not to prevent user enumeration.',
          scenarioTitle: 'Real-World Scenario: Catching an Architectural Flaw Before Coding',
          scenario: 'During a 30-minute design review for a file-export feature, engineers notice the proposed design generates predictable public URLs (`/exports/report-1042.pdf`). Before a single line of code is written, they redesign it to stream files through an authenticated endpoint checking document ownership.',
          takeaways: [
            'Security is an engineering quality attribute that must be designed in, not patched on after release.',
            'Abuse cases and security acceptance criteria make security testable during sprint reviews.',
            'Automated DevSecOps gates give developers immediate feedback within minutes of a pull request.'
          ],
          references: [
            'NIST SP 800-218: Secure Software Development Framework (SSDF) Version 1.1',
            'OWASP SAMM (owaspsamm.org)'
          ]
        },
        {
          title: 'Saltzer & Schroeder Secure Design Principles',
          duration: '15 min',
          videoTitle: 'What Is Least Privilege Access?',
          videoChannel: 'Keeper Security',
          videoUrl: 'https://www.youtube.com/watch?v=qLu7S1DxneY',
          intro: 'In 1975, Jerome Saltzer and Michael Schroeder published eight timeless engineering principles for protecting information in computer systems. Nearly five decades later, virtually every catastrophic software vulnerability traces back to violating one of these principles.',
          objectives: [
            'Define Economy of Mechanism, Fail-Safe Defaults, Complete Mediation, and Open Design.',
            'Apply Separation of Privilege, Least Privilege, Least Common Mechanism, and Psychological Acceptability.',
            'Refactor insecure code patterns that fail open or rely on security by obscurity.'
          ],
          concepts: 'Economy of Mechanism keeps security-critical code small and simple so it can be thoroughly audited. Fail-Safe Defaults means access decisions default to "Deny" unless explicitly granted, and errors always fail closed. Complete Mediation requires checking authorization on every single request rather than caching permission checks blindly. Open Design states that security must depend on the secrecy of cryptographic keys, never on hiding the source code or algorithm.',
          terminology: [
            ['Fail-Safe Defaults (Fail Closed)', 'Denying access by default when a permission rule is missing or when an exception occurs during verification.'],
            ['Complete Mediation', 'Verifying authority on every access attempt to every object without relying on untrusted client state.'],
            ['Open Design', 'Principle (aligned with Kerckhoffs Principle) that system security should not depend on keeping the design secret.'],
            ['Psychological Acceptability', 'Designing security UX so that the secure path is intuitive and effortless for users.']
          ],
          stepsTitle: 'Auditing Code for Secure Design Principle Compliance',
          steps: [
            'Verify all authorization middleware defaults to `401/403` unless positive verification succeeds (Fail-Safe Defaults).',
            'Confirm every API route re-validates the session token and user active status on the server (Complete Mediation).',
            'Check that database accounts used by the web app do not have `DROP TABLE` or OS shell privileges (Least Privilege).',
            'Ensure security controls like accessibility and MFA are frictionless for legitimate users (Psychological Acceptability).'
          ],
          exampleTitle: 'Practical Lab Activity: Fixing a Fail-Open Authentication Bug',
          example: 'Compare an insecure fail-open snippet:\n`try { verifyToken(token); } catch (e) { console.log(e); } return sendSecretData();`\nwith the secure fail-closed pattern used in AccessEase `server/index.js`:\n`try { req.user = jwt.verify(token, SECRET); ... next(); } catch { return res.status(401).json({ error: "Your session has expired." }); }`',
          scenarioTitle: 'Real-World Scenario: Security by Obscurity Failure in Hidden Admin URLs',
          scenario: 'A developer skips adding authentication middleware to `/api/internal-admin-export-9823` assuming nobody will guess the URL. Web crawlers, browser history, or JavaScript bundle inspection immediately expose the path, violating Open Design and Complete Mediation.',
          takeaways: [
            'Always fail closed: if an error occurs during authentication or authorization, deny the request immediately.',
            'Security by obscurity is not a control; assume attackers can read your client-side bundle and API paths.',
            'Usable, accessible security (Psychological Acceptability) prevents users from seeking insecure workarounds.'
          ],
          references: [
            'Saltzer & Schroeder (1975): The Protection of Information in Computer Systems',
            'OWASP Secure Product Design Cheat Sheet'
          ]
        }
      ]
    },
    {
      number: 2,
      title: 'Threat Modeling with STRIDE & DREAD',
      lessons: [
        {
          title: 'Data Flow Diagrams (DFDs) & Trust Boundaries',
          duration: '20 min',
          videoTitle: 'STRIDE Threat Modeling for Beginners - In 20 Minutes',
          videoChannel: 'Netsec Explained',
          videoUrl: 'https://www.youtube.com/watch?v=rEnJYNkUde0',
          intro: 'You cannot defend a system you do not understand. Threat modeling begins by decomposing an application into a Data Flow Diagram (DFD) that makes every process, data store, external dependency, and trust boundary explicit.',
          objectives: [
            'Draw level-0 and level-1 Data Flow Diagrams using standard symbols (External Entities, Processes, Data Stores, Data Flows).',
            'Identify Trust Boundaries where privilege levels or administrative control change.',
            'Apply Adam Shostack Four Question Framework for Threat Modeling.'
          ],
          concepts: 'Adam Shostack distills threat modeling into four questions: (1) What are we working on? (2) What can go wrong? (3) What are we going to do about it? (4) Did we do a good job? To answer Question 1, engineers map DFDs with four core elements and draw dashed lines representing Trust Boundaries wherever data crosses between different privilege domains (e.g., Browser -> Express Server, Express Server -> SQLite DB).',
          terminology: [
            ['External Entity', 'A user, browser, or third-party system outside your direct application control (drawn as a rectangle).'],
            ['Process', 'Code or service that transforms data or makes decisions (drawn as a circle or rounded rectangle).'],
            ['Data Store', 'Database, filesystem, cache, or localStorage where data rests (drawn as parallel lines).'],
            ['Trust Boundary', 'A boundary across which two principals have different levels of trust or privilege (drawn as a dashed line).']
          ],
          stepsTitle: 'Step-by-Step Procedure to Build a Level-1 DFD',
          steps: [
            'List all external actors (Student Browser, Admin Browser, External Video CDN).',
            'Map internal application processes (Auth Service, Course API, Admin Controller).',
            'Add persistent data stores (`users`, `courses`, `progress` tables in SQLite, JWT in `localStorage`).',
            'Draw directional arrows for every data flow and mark Trust Boundaries wherever untrusted input enters a privileged process.'
          ],
          exampleTitle: 'Practical Lab Activity: Mapping Trust Boundaries in AccessEase',
          example: 'Trace the AccessEase architecture: Boundary 1 separates the React client (`http://localhost:5173`) from the Express API (`/api/*`). Every request crossing Boundary 1 must pass rate limiting, JSON schema validation, and JWT authentication (`auth` / `admin` middleware).',
          scenarioTitle: 'Real-World Scenario: Implicit Trust Between Microservices',
          scenario: 'An engineering team assumes their internal billing microservice only receives requests from the API gateway, so they omit authentication on the internal boundary. When a neighboring container in the cluster is compromised, the attacker calls the billing service directly across the unguarded trust boundary.',
          takeaways: [
            'Every arrow crossing a Trust Boundary requires authentication, authorization, and input validation.',
            'Threat modeling is most effective when performed collaboratively by developers and security engineers before coding.',
            'Keep DFDs updated whenever new APIs, webhooks, or data stores are introduced.'
          ],
          references: [
            'Threat Modeling Manifesto (threatmodelingmanifesto.org)',
            'Adam Shostack: Threat Modeling — Designing for Security'
          ]
        },
        {
          title: 'Applying the STRIDE Methodology & Prioritizing Mitigations',
          duration: '20 min',
          videoTitle: 'Understanding STRIDE: An Easy Guide to Threat Modeling',
          videoChannel: 'Computing & Coding',
          videoUrl: 'https://www.youtube.com/watch?v=J3V4x5QtFus',
          intro: 'Once your Data Flow Diagram and Trust Boundaries are mapped, STRIDE provides a systematic mnemonic to uncover threats against every component and data flow.',
          objectives: [
            'Define Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, and Elevation of Privilege.',
            'Map each STRIDE threat category to the security property it violates and its standard engineering mitigation.',
            'Prioritize identified threats using risk impact and exploitability.'
          ],
          concepts: 'STRIDE maps directly to core security properties:\n- **Spoofing** violates *Authenticity* (mitigated by strong authentication, MFA, TLS certificates).\n- **Tampering** violates *Integrity* (mitigated by parameterized queries, HMACs, digital signatures, file permissions).\n- **Repudiation** violates *Non-Repudiation / Accountability* (mitigated by immutable audit logs and cryptographic signatures).\n- **Information Disclosure** violates *Confidentiality* (mitigated by encryption in transit/at rest, proper access checks, safe error messages).\n- **Denial of Service** violates *Availability* (mitigated by rate limiting, payload size limits, resource quotas).\n- **Elevation of Privilege** violates *Authorization* (mitigated by server-side RBAC, least privilege, sandboxing).',
          terminology: [
            ['Spoofing', 'Impersonating another user, device, or service identity.'],
            ['Tampering', 'Unauthorized modification of data in transit or in storage.'],
            ['Repudiation', 'Denying having performed an action when the system lacks tamper-evident audit logs.'],
            ['Elevation of Privilege', 'Gaining higher permissions than authorized (e.g., Student invoking Administrator endpoints).']
          ],
          stepsTitle: 'Conducting a STRIDE-per-Element Review',
          steps: [
            'Select each Data Flow, Process, and Data Store that crosses or sits adjacent to a Trust Boundary.',
            'Walk through S-T-R-I-D-E and ask how an adversary could execute each threat against that specific element.',
            'Document the concrete mitigation already in place or open an engineering ticket for missing controls.',
            'Write an automated regression test verifying the mitigation works (e.g., verifying a Student token receives HTTP 403 on `/api/admin/courses`).'
          ],
          exampleTitle: 'Practical Lab Activity: STRIDE Analysis of `/api/auth/login`',
          example: '- **Spoofing**: Credential stuffing -> Mitigated by bcrypt password verification + `authLimit`.\n- **Tampering**: Modifying JWT role claim -> Mitigated by HMAC-SHA256 signature verification (`jwt.verify`) + DB role lookup.\n- **Information Disclosure**: User enumeration or password hash leak -> Mitigated by generic `"Email or password is incorrect"` message and selecting only safe columns (`id, name, email, role`).\n- **Denial of Service**: 100MB JSON body or brute force -> Mitigated by `express.json({ limit: "1mb" })` and `rateLimit`.',
          scenarioTitle: 'Real-World Scenario: Elevation of Privilege via Unverified JWT Claims',
          scenario: 'An application decodes a JWT using `jwt.decode()` instead of `jwt.verify()` or trusts a `"role": "admin"` field sent in the POST body during registration. A STRIDE review under Tampering and Elevation of Privilege immediately catches and fixes this flaw.',
          takeaways: [
            'STRIDE turns brainstorming into a repeatable engineering checklist.',
            'Every STRIDE category pairs with proven architectural patterns (AuthN, Integrity, Logging, Encryption, Quotas, AuthZ).',
            'Threat models should produce actionable code changes and automated security tests.'
          ],
          references: [
            'Microsoft Threat Modeling Tool & STRIDE Guidance',
            'OWASP Threat Modeling Cheat Sheet'
          ]
        }
      ]
    },
    {
      number: 3,
      title: 'Input Validation, Output Encoding & Injection Defense',
      lessons: [
        {
          title: 'Allowlist Input Validation, Type Safety & Canonicalization',
          duration: '15 min',
          videoTitle: 'Zero Stars  | Juice Shop | OWASP | Improper Input Validation   | Educational',
          videoChannel: 'Secure7',
          videoUrl: 'https://www.youtube.com/watch?v=GKJL7_xIpo8',
          intro: 'All input crossing a trust boundary—whether from query parameters, POST JSON bodies, HTTP headers, cookies, or uploaded filenames—is untrusted until proven valid. Strict server-side allowlist validation is the first line of defense in application code.',
          objectives: [
            'Contrast allowlist (inclusion) validation with denylist (exclusion) filtering.',
            'Explain why canonicalization must occur before validation to prevent path traversal and double-encoding bypasses.',
            'Validate data types, numeric bounds, string lengths, and structural schemas on the server.'
          ],
          concepts: 'Denylisting attempts to block known bad patterns (like stripping `<script>` or `../`), which attackers routinely bypass using nested strings (`....//`) or alternate encodings (`%2e%2e%2f`). Allowlisting defines the exact expected type, character set, length, and numeric range, rejecting everything else. When validating file paths or URLs, canonicalization resolves relative segments (`path.resolve`) first, and then verifies the canonical path starts with the intended base directory.',
          terminology: [
            ['Allowlist Validation', 'Accepting only inputs that strictly match a known-good specification of type, length, format, and range.'],
            ['Denylist Filtering', 'Attempting to block known malicious substrings—prone to bypasses via encoding or obfuscation.'],
            ['Canonicalization (C14N)', 'Converting data that has multiple possible representations (e.g., URL-encoded paths) into its single standard form before validation.'],
            ['Mass Assignment (Over-Posting)', 'Vulnerability where an framework automatically binds all client JSON properties onto an internal database model (e.g., overwriting `role` or `isAdmin`).']
          ],
          stepsTitle: 'Implementing Server-Side Input Validation',
          steps: [
            'Enforce request body size limits (`express.json({ limit: "1mb" })`) and reject unexpected content types.',
            'Destructure only the explicit fields expected by the endpoint to prevent Mass Assignment.',
            'Coerce and clamp numeric parameters (`Math.min(max, Math.max(min, Number(val)))`) and validate strings against strict length and format rules.',
            'For enum fields (such as theme or status), verify membership in a fixed array (`["light", "dark", "contrast"].includes(p.theme)`).'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting Preference Validation in AccessEase',
          example: 'Examine `PUT /api/preferences` in `server/index.js`:\n`const font=Math.min(200,Math.max(90,Number(p.fontScale)||100)), line=Math.min(2.2,Math.max(1.2,Number(p.lineSpacing)||1.5)), theme=["light","dark","contrast"].includes(p.theme)?p.theme:"light"`\nNotice how numeric bounds clamping and strict enum allowlisting make it impossible to store invalid or malicious values.',
          scenarioTitle: 'Real-World Scenario: GitHub 2012 Mass Assignment Vulnerability',
          scenario: 'In 2012, a user demonstrated that Ruby on Rails mass assignment without `attr_accessible` allowed submitting extra form fields in an HTTP request to associate an SSH public key with any repository. Explicit field destructuring and schema validation completely prevent mass assignment.',
          takeaways: [
            'Client-side HTML5 validation (`required`, `minLength`, `type="email"`) improves UX and accessibility, but security requires server-side validation.',
            'Always canonicalize before validating, and never rely on denylist regexes alone.',
            'Explicitly pick allowed fields from `req.body` rather than passing `req.body` directly into database models.'
          ],
          references: [
            'OWASP Input Validation Cheat Sheet',
            'CWE-20: Improper Input Validation'
          ]
        },
        {
          title: 'Parameterized Queries & Eliminating Command/SQL Injection',
          duration: '15 min',
          videoTitle: 'Hacking Websites with SQL Injection - Computerphile',
          videoChannel: 'Computerphile',
          videoUrl: 'https://www.youtube.com/watch?v=_jKylhJtPmI',
          intro: 'Injection flaws occur when untrusted user input is concatenated directly into a command or query string, allowing the attacker to alter the syntax tree of the SQL query or OS shell command. Separation of code and data via parameterized queries eliminates SQL injection completely.',
          objectives: [
            'Explain how string concatenation in SQL queries enables authentication bypass and data extraction.',
            'Use parameterized queries (prepared statements with `?` or `$1` placeholders) so user input is treated strictly as literal data.',
            'Avoid OS command injection by using safe argument-array APIs (`execFile` / `spawn`) instead of shell strings (`exec`).'
          ],
          concepts: 'When a database executes a parameterized query (`SELECT * FROM users WHERE email = ?`, `[userInput]`), the SQL engine compiles the query structure first and binds the parameter value afterward as a typed scalar literal. Even if `userInput` contains `\' OR 1=1 --`, it is never parsed as SQL syntax. Similarly, in Node.js, `child_process.exec("ping " + host)` invokes `/bin/sh` and is vulnerable to `; rm -rf`, whereas `execFile("ping", [host])` passes arguments directly as an array without invoking a shell.',
          terminology: [
            ['Parameterized Query (Prepared Statement)', 'Database query mechanism that separates the SQL command structure from bound parameter values.'],
            ['SQL Injection (CWE-89)', 'Vulnerability where untrusted input modifies the structure of a SQL statement via string concatenation.'],
            ['OS Command Injection (CWE-78)', 'Vulnerability where untrusted input is passed to a system shell interpreter (`sh`, `cmd.exe`, `powershell`).'],
            ['Second-Order Injection', 'Injection payload stored safely in the database first, but later concatenated unsafely into another query or script.']
          ],
          stepsTitle: 'Auditing Code for Injection Safety',
          steps: [
            'Search the codebase for template literals or `+` concatenation inside SQL calls (`db.run`, `db.exec`, `query`).',
            'Replace all dynamic values with `?` or `$1` parameter placeholders passed in a separate parameter array.',
            'For dynamic `ORDER BY` column names (which cannot be bound as value parameters), validate the column name against a strict hardcoded allowlist map.',
            'Replace any `eval()`, `new Function()`, or shell `exec()` calls with safe structured APIs.'
          ],
          exampleTitle: 'Practical Lab Activity: Comparing Vulnerable vs Parameterized SQL',
          example: 'Vulnerable (NEVER DO THIS):\n`db.exec(\`SELECT * FROM courses WHERE id = \${req.params.id}\`)`\nSecure (AccessEase `server/index.js`):\n`one("SELECT * FROM courses WHERE id=? AND status=\'Published\'", [req.params.id])`',
          scenarioTitle: 'Real-World Scenario: Parameterizing Dynamic Search Filters',
          scenario: 'A developer builds a course search endpoint. Even if the search term comes from a trusted logged-in user, concatenating `WHERE title LIKE \'%${search}%\'` allows any user to dump the `users` table via `UNION SELECT`. Binding `[\`%\${search}%\`]` to `WHERE title LIKE ?` keeps the query completely safe.',
          takeaways: [
            'Parameterized queries are 100% effective against SQL injection when used consistently.',
            'Never pass untrusted input into a system shell (`exec`), `eval()`, or raw HTML sink (`dangerouslySetInnerHTML`).',
            'Defense-in-depth combines parameterized queries with least-privilege database accounts.'
          ],
          references: [
            'OWASP SQL Injection Prevention Cheat Sheet',
            'CWE-89: Improper Neutralization of Special Elements used in an SQL Command'
          ]
        }
      ]
    },
    {
      number: 4,
      title: 'Memory Safety, Concurrency & Resource Management',
      lessons: [
        {
          title: 'Memory Corruption Vulnerabilities: Buffer Overflows & Use-After-Free',
          duration: '15 min',
          videoTitle: 'Running a Buffer Overflow Attack - Computerphile',
          videoChannel: 'Computerphile',
          videoUrl: 'https://www.youtube.com/watch?v=1S0aBV-Waeo',
          intro: 'In systems programming languages like C and C++, manual memory management and unchecked pointer arithmetic can lead to spatial and temporal memory safety bugs—consistently ranking among the most severe vulnerabilities in operating systems, browsers, and network daemons.',
          objectives: [
            'Distinguish between spatial memory bugs (Stack/Heap Buffer Overflows, Out-of-Bounds Reads) and temporal bugs (Use-After-Free, Double Free).',
            'Explain compiler and OS exploit mitigations: Stack Canaries, ASLR, DEP/NX, and Control Flow Integrity (CFI).',
            'Understand the shift toward memory-safe languages (Rust, Go, Java, C#, JavaScript) for new critical components.'
          ],
          concepts: 'A stack buffer overflow occurs when a program writes more bytes into a fixed-size stack array (e.g., via unsafe `gets()` or `strcpy()`) than allocated, overwriting adjacent variables or the saved return address. An Out-of-Bounds Read (like OpenSSL Heartbleed) reads past the end of a buffer, leaking sensitive heap memory. Use-After-Free (UAF) occurs when a program continues to dereference a pointer after `free()` has returned that heap chunk to the allocator.',
          terminology: [
            ['Stack Canary', 'A random secret value placed on the stack before the return address; if overwritten before function return, the program aborts immediately.'],
            ['ASLR', 'Address Space Layout Randomization — randomizes the memory locations of the stack, heap, and shared libraries on each execution.'],
            ['DEP / NX (No-Execute)', 'Hardware CPU page-table bit (`NX`/`XD`) marking stack and heap memory pages as non-executable data.'],
            ['Use-After-Free (CWE-416)', 'Referencing memory after it has been freed, allowing attackers to reallocate controlled data into that slot.']
          ],
          stepsTitle: 'Eliminating Memory Safety Defects in Systems Code',
          steps: [
            'Prefer memory-safe languages (Rust, Go, managed runtimes) for new parsers and network-facing services.',
            'In C/C++, replace unsafe functions (`strcpy`, `sprintf`, `gets`) with bounds-checked alternatives (`snprintf`, `std::string`, `std::span`).',
            'Compile with modern hardening flags (`-fstack-protector-strong -D_FORTIFY_SOURCE=2 -fPIE -pie -Wl,-z,relro,-z,now`).',
            'Fuzz parsers continuously using AddressSanitizer (ASan) and UndefinedBehaviorSanitizer (UBSan).'
          ],
          exampleTitle: 'Practical Example: Understanding the Heartbleed Out-of-Bounds Read (CVE-2014-0160)',
          example: 'In the TLS Heartbeat extension, a client sent a payload along with a 16-bit `payload_length` field. OpenSSL allocated a response buffer of `payload_length` (up to 64 KB) and ran `memcpy(bp, pl, payload)` without checking that the client actually sent `payload_length` bytes—leaking up to 64 KB of server heap memory per request.',
          scenarioTitle: 'Real-World Scenario: CISA Memory Safe Roadmaps',
          scenario: 'Industry studies by Microsoft and Google show that roughly 70% of all high-severity CVEs in large C/C++ codebases are memory safety bugs. Adopting Rust or memory-safe sandboxes for untrusted media/font parsers eliminates this entire class of vulnerabilities at compile time.',
          takeaways: [
            'Always validate buffer lengths against actual received byte counts, never against untrusted length fields inside the packet.',
            'ASLR, DEP/NX, and Stack Canaries raise the cost of exploitation, while bounds checking and memory-safe languages eliminate the root cause.',
            'AddressSanitizer (ASan) during CI fuzzing detects out-of-bounds and use-after-free bugs immediately.'
          ],
          references: [
            'CISA / NSA: The Case for Memory Safe Roadmaps',
            'MITRE CWE-787 (Out-of-bounds Write) & CWE-125 (Out-of-bounds Read)'
          ]
        },
        {
          title: 'Race Conditions (TOCTOU), Integer Overflows & DoS Resilience',
          duration: '15 min',
          videoTitle: 'File Path Race Condition & How To Prevent It - bin 0x31',
          videoChannel: 'LiveOverflow',
          videoUrl: 'https://www.youtube.com/watch?v=5g137gsB9Wk',
          intro: 'Even in memory-safe languages like JavaScript, Python, or Go, logical concurrency bugs (Time-of-Check to Time-of-Use race conditions), integer precision issues, and algorithmic complexity attacks (ReDoS) can break security invariants.',
          objectives: [
            'Identify Time-of-Check to Time-of-Use (TOCTOU) race conditions in file and database operations.',
            'Prevent concurrent state corruption using atomic database transactions and unique constraints.',
            'Mitigate Regular Expression Denial of Service (ReDoS) and resource exhaustion.'
          ],
          concepts: 'A TOCTOU race condition happens when a program checks a precondition (e.g., "Does the user have enough balance?" or "Is this course already enrolled?") and then performs a state change in a separate non-atomic step. If two concurrent requests arrive simultaneously, both pass the check before either writes the update! Database `UNIQUE` constraints, `INSERT OR IGNORE` / `ON CONFLICT`, and atomic `UPDATE ... WHERE balance >= amount` statements eliminate TOCTOU races.',
          terminology: [
            ['TOCTOU (CWE-367)', 'Time-of-Check to Time-of-Use — race condition where state changes between a security check and the subsequent operation.'],
            ['Idempotency', 'Property where performing an operation multiple times produces the same state as performing it once.'],
            ['ReDoS', 'Regular Expression Denial of Service — catastrophic backtracking in vulnerable regex patterns blocking the event loop.'],
            ['Atomic Operation', 'An operation that completes entirely as a single indivisible unit or does not happen at all.']
          ],
          stepsTitle: 'Making Database State Transitions Atomic & Idempotent',
          steps: [
            'Define database-level `UNIQUE` constraints on natural keys (e.g., `UNIQUE(user_id, course_id)` on `enrollments`).',
            'Use atomic upsert statements (`INSERT OR IGNORE` or `ON CONFLICT(...) DO UPDATE`) instead of separate `SELECT` then `INSERT` queries.',
            'Avoid nested repeating quantifiers in regular expressions (like `(a+)+$`) that cause exponential backtracking on long strings.',
            'Enforce pagination and maximum page limits on all list APIs.'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting Atomic Upserts in AccessEase',
          example: 'Look at how AccessEase records lesson completion in `server/index.js`:\n`INSERT INTO progress(user_id,lesson_id,completed,completed_at) VALUES(?,?,1,CURRENT_TIMESTAMP) ON CONFLICT(user_id,lesson_id) DO UPDATE SET completed=1,completed_at=CURRENT_TIMESTAMP`\nBacked by `UNIQUE(user_id, lesson_id)`, rapid double-clicks never create duplicate progress rows!',
          scenarioTitle: 'Real-World Scenario: Gift Card Redemption Race Condition',
          scenario: 'An e-commerce API checks `if (!coupon.redeemed)` in application code and then credits the account. An attacker sends 20 parallel HTTP requests in the same millisecond; all 20 pass the `SELECT` check before the `UPDATE` commits. Moving the check into an atomic `UPDATE coupons SET redeemed=1 WHERE code=? AND redeemed=0` and checking `changes === 1` stops the exploit completely.',
          takeaways: [
            'Never rely on a separate `SELECT` followed by `INSERT`/`UPDATE` for security-critical state checks without a transaction or unique constraint.',
            'In single-threaded event loops like Node.js, catastrophic regex backtracking (ReDoS) blocks all concurrent users.',
            'Idempotent APIs and database constraints ensure data integrity under concurrent load.'
          ],
          references: [
            'CWE-362: Concurrent Execution using Shared Resource with Improper Synchronization',
            'OWASP Regular Expression Denial of Service (ReDoS) Guide'
          ]
        }
      ]
    },
    {
      number: 5,
      title: 'Secrets Management, Error Handling & Audit Logging',
      lessons: [
        {
          title: 'Secrets Management, Environment Variables & Key Rotation',
          duration: '15 min',
          videoTitle: 'Secrets Management: Secure Credentials & Avoid Data Leaks',
          videoChannel: 'IBM Technology',
          videoUrl: 'https://www.youtube.com/watch?v=BqekRTA6VCs',
          intro: 'Hardcoding API keys, JWT signing secrets, or database passwords in source code is one of the most frequent causes of cloud and application breaches. Once committed to Git history, a secret remains exposed even if deleted in a later commit.',
          objectives: [
            'Eliminate hardcoded credentials from source code and frontend bundles.',
            'Manage secrets securely using `.env` files (excluded via `.gitignore`), OS environment variables, and dedicated secret managers.',
            'Implement pre-commit secret scanning and zero-downtime key rotation.'
          ],
          concepts: 'Per the Twelve-Factor App methodology, configuration and secrets must be strictly separated from code. Local development uses `.env` files listed in `.gitignore` alongside a committed `.env.example` template containing only placeholder names. Production deployments inject secrets at runtime from a dedicated vault (AWS Secrets Manager, HashiCorp Vault, Azure Key Vault) with short-lived dynamic credentials and automated rotation.',
          terminology: [
            ['Secret Sprawl', 'Uncontrolled distribution of API keys, tokens, and certificates across Git repos, CI logs, Slack messages, and `.env` files.'],
            ['Pre-Commit Secret Scanning', 'Automated tooling (`gitleaks`, `trufflehog`) that blocks `git commit` if high-entropy keys or token patterns are staged.'],
            ['Dual-Key Rotation', 'Accepting both the current and previous signing key (`kid`) during a transition window so rotation does not invalidate active sessions.'],
            ['Frontend Bundle Exposure', 'Any `VITE_*` or `REACT_APP_*` variable bundled into client JavaScript is publicly readable by every browser user.']
          ],
          stepsTitle: 'Implementing a Secure Secrets Hygiene Workflow',
          steps: [
            'Add `.env`, `*.pem`, `*.key`, and local database files to `.gitignore` before the first commit.',
            'Provide a safe `.env.example` documenting required environment variable names without real secrets.',
            'Never embed private API keys or JWT secrets in client-side React code.',
            'If a secret is ever accidentally committed to Git, immediately revoke and rotate the secret—rewriting Git history alone is not sufficient.'
          ],
          exampleTitle: 'Practical Lab Activity: Auditing `.gitignore` and `.env.example`',
          example: 'Inspect `server/.env.example` in AccessEase (`PORT=5000`, `JWT_SECRET=replace-this-...`, `CLIENT_ORIGIN=http://localhost:5173`) and verify that `server/index.js` loads configuration via `dotenv.config()` and `process.env.JWT_SECRET`.',
          scenarioTitle: 'Real-World Scenario: Leaked Cloud Keys in Public GitHub Commits',
          scenario: 'Automated bots scan public GitHub commits within seconds of `git push` looking for `AKIA...` (AWS keys) or `sk_live_...` (Stripe keys). Pre-commit hooks (`gitleaks`) and GitHub Push Protection block the push before the secret ever leaves the developer laptop.',
          takeaways: [
            'Never commit real secrets to version control; if a secret touches Git, consider it compromised and rotate it immediately.',
            'Client-side environment variables (`import.meta.env.VITE_*`) are public configuration, never private secrets.',
            'Automated secret scanning in both pre-commit hooks and CI pipelines provides essential safety nets.'
          ],
          references: [
            'OWASP Secrets Management Cheat Sheet',
            'NIST SP 800-57: Recommendation for Key Management'
          ]
        },
        {
          title: 'Fail-Safe Error Handling & Tamper-Evident Security Logging',
          duration: '15 min',
          videoTitle: 'Security Logging & Monitoring Failures | OWASP Top 10 Explained with Demo',
          videoChannel: 'Secure7',
          videoUrl: 'https://www.youtube.com/watch?v=hs5pYwwz5FU',
          intro: 'Verbose stack traces returned to end users give attackers a blueprint of internal file paths, SQL schemas, and library versions—while insufficient server-side logging leaves defenders blind during an incident. Secure applications pair generic user-facing errors with structured, privacy-safe server audit logs.',
          objectives: [
            'Prevent information disclosure by returning safe, generic error messages to clients while logging detailed context server-side.',
            'Determine what security events must be logged (authentication successes/failures, authorization denials, admin changes) and what must NEVER be logged (passwords, tokens, PII).',
            'Defend against Log Injection (CRLF injection) by using structured JSON logging.'
          ],
          concepts: 'An unhandled exception handler at the end of the middleware chain (`app.use((err, req, res, next) => ...)`) acts as a safety net: it logs the error internally and returns a clean `500 {"error": "An unexpected server error occurred"}` without leaking stack traces or database internals. Security audit logs should record *Who, What, When, Where, and Outcome* in structured JSON while redacting sensitive fields (`Authorization` headers, `password` fields, session tokens).',
          terminology: [
            ['Stack Trace Leakage (CWE-209)', 'Returning internal call stacks, SQL queries, or file paths in HTTP error responses.'],
            ['Log Injection (CWE-117)', 'Inserting newline (`\\r\\n`) characters in user input to forge fake log entries in plain-text log files.'],
            ['Structured Logging', 'Writing log events as machine-parseable JSON objects with fixed schema fields (`timestamp`, `level`, `event`, `userId`, `ip`).'],
            ['Log Redaction', 'Automatically masking sensitive fields (`password`, `token`, `secret`, `cookie`) before logs are written or shipped.']
          ],
          stepsTitle: 'Designing a Security Audit Logging Policy',
          steps: [
            'Install a global Express error-handling middleware that hides internal exception details from HTTP responses.',
            'Log all authentication events (login success/failure, registration), authorization failures (`403`), and administrative mutations (`create/delete course`).',
            'Never log plaintext passwords, password hashes, JWT tokens, or private user accessibility preferences.',
            'Ship logs in append-only structured format to a centralized SIEM with synchronized NTP timestamps.'
          ],
          exampleTitle: 'Practical Lab Activity: Reviewing Express Error Middleware',
          example: 'Inspect line 130 of AccessEase `server/index.js`:\n`app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:"An unexpected server error occurred"})})`\nNotice how internal details are logged only to the server console while the client receives a safe, consistent JSON object.',
          scenarioTitle: 'Real-World Scenario: Plaintext Passwords Accidentally Logged on Failed Login',
          scenario: 'A company logs the entire `req.body` whenever a 400/401 error occurs. When users mistype their email into the password field or vice versa, plaintext passwords end up stored in centralized log aggregators accessible to dozens of engineers.',
          takeaways: [
            'User-facing errors should be helpful to humans without revealing internal implementation details to attackers.',
            'Never log `req.body` or `req.headers` raw on authentication endpoints—always redact `password` and `authorization`.',
            'Structured JSON logging prevents CRLF log injection and simplifies SIEM correlation.'
          ],
          references: [
            'OWASP Logging Cheat Sheet & Error Handling Cheat Sheet',
            'CWE-209: Generation of Error Message Containing Sensitive Information'
          ]
        }
      ]
    },
    {
      number: 6,
      title: 'Automated Security Testing (SAST, DAST, SCA & SBOM)',
      lessons: [
        {
          title: 'Static (SAST) vs Dynamic (DAST) Application Security Testing',
          duration: '15 min',
          videoTitle: 'Application Security 101: SAST vs DAST Explained',
          videoChannel: 'Aikido Security',
          videoUrl: 'https://www.youtube.com/watch?v=91E7i65YT1g',
          intro: 'Manual code review does not scale alone across thousands of commits. Automated Static Application Security Testing (SAST) and Dynamic Application Security Testing (DAST) provide complementary white-box and black-box verification in CI/CD pipelines.',
          objectives: [
            'Compare how SAST (white-box source/AST analysis) and DAST (black-box runtime HTTP testing) discover vulnerabilities.',
            'Understand the strengths, blind spots, and false-positive trade-offs of each approach.',
            'Combine SAST, DAST, and targeted security unit tests in a continuous integration workflow.'
          ],
          concepts: 'SAST tools (e.g., Semgrep, CodeQL, SonarQube) parse source code into an Abstract Syntax Tree (AST) and perform taint tracking from untrusted `sources` (`req.body`, `req.query`) to dangerous `sinks` (`db.exec`, `eval`, `innerHTML`) without running the application. DAST tools (e.g., OWASP ZAP) interact with a running staging instance over HTTP, discovering runtime configuration issues, missing security headers, CORS misconfigurations, and authentication flaws that static analysis cannot see.',
          terminology: [
            ['SAST', 'Static Application Security Testing — analyzes source code or bytecode at rest for insecure coding patterns and taint flows.'],
            ['DAST', 'Dynamic Application Security Testing — probes a running application from the outside via HTTP requests.'],
            ['Taint Analysis', 'Tracking untrusted user input (`source`) through variable assignments until it reaches a security-sensitive operation (`sink`) without a `sanitizer`.'],
            ['Abstract Syntax Tree (AST)', 'Tree representation of the syntactic structure of source code used by compilers and SAST engines.']
          ],
          stepsTitle: 'Building an Automated Security Verification Pipeline',
          steps: [
            'Run fast SAST rules (Semgrep / ESLint security plugins) on every pull request diff to catch dangerous sinks immediately.',
            'Execute automated integration tests verifying authentication (`401`) and RBAC (`403`) on all protected routes.',
            'Deploy to an isolated staging environment and run an authenticated OWASP ZAP DAST baseline scan.',
            'Triage findings by severity and block merges on high-confidence Critical/High vulnerabilities.'
          ],
          exampleTitle: 'Practical Example: Writing a Mental Taint-Tracking Rule',
          example: 'Trace the flow in an Express route:\n- **Source**: `const id = req.params.id`\n- **Sanitizer / Safe Binding**: Passed as second argument `[id]` to `db.exec(sql, params)`\n- **Sink**: SQL execution.\nBecause the parameter is bound separately rather than interpolated into `sql`, the taint flow is safely neutralized.',
          scenarioTitle: 'Real-World Scenario: Why Neither SAST Nor DAST Alone Is Enough',
          scenario: 'SAST easily spots a hardcoded SQL string concatenation in a rarely used code branch, but misses a misconfigured Nginx reverse proxy header. Conversely, DAST immediately catches the missing `Content-Security-Policy` header in production responses. Together they cover both code and runtime.',
          takeaways: [
            'SAST finds code-level flaws early with exact file and line numbers; DAST finds runtime and configuration flaws.',
            'Taint analysis models security as Sources -> Sanitizers/Validators -> Sinks.',
            'Custom Semgrep/CodeQL rules can codify project-specific security invariants (e.g., requiring `admin` middleware on `/api/admin/*`).'
          ],
          references: [
            'NIST SP 800-218 (SSDF) PW.7 & PW.8: Review and Test Executable Code',
            'OWASP Web Security Testing Guide (WSTG)'
          ]
        },
        {
          title: 'Software Supply Chain Security, SCA & SBOMs',
          duration: '15 min',
          videoTitle: 'Software Bill of Materials (SBOM) Explained: What It Is and Why It Matters for Security',
          videoChannel: 'Harness',
          videoUrl: 'https://www.youtube.com/watch?v=B-y4lXinVLU',
          intro: 'In modern web applications, 80–90% of the deployed code comes from third-party open-source packages (`node_modules`, PyPI, Maven). Securing the software supply chain requires Software Composition Analysis (SCA), lockfile integrity, and Software Bills of Materials (SBOMs).',
          objectives: [
            'Use Software Composition Analysis (`npm audit`, Dependabot, Snyk, OSV-Scanner) to detect known CVEs in direct and transitive dependencies.',
            'Defend against typosquatting, dependency confusion, and malicious install scripts.',
            'Generate and interpret Software Bills of Materials (SBOMs) in CycloneDX and SPDX formats.'
          ],
          concepts: 'When you install a single top-level package, it often pulls in dozens of transitive dependencies. Software Composition Analysis (SCA) cross-references your exact dependency tree (`package-lock.json`) against vulnerability databases (NVD, GitHub Advisory Database, OSV.dev). An SBOM (Software Bill of Materials) is a formal machine-readable inventory of every component, version, license, and cryptographic hash in a software build—enabling instant impact assessment when a new zero-day (like Log4Shell) is announced.',
          terminology: [
            ['SCA', 'Software Composition Analysis — automated scanning of open-source dependencies for known vulnerabilities and license risks.'],
            ['Transitive Dependency', 'A dependency of one of your dependencies (e.g., Package A depends on Package B, which depends on Package C).'],
            ['SBOM', 'Software Bill of Materials — machine-readable inventory (CycloneDX or SPDX) of all software components and versions.'],
            ['Dependency Confusion', 'Attack where a public registry package with the same name and higher version number overrides a private internal package.']
          ],
          stepsTitle: 'Hardening Node.js & Frontend Dependency Management',
          steps: [
            'Commit `package-lock.json` to version control and use `npm ci` in CI/CD builds to verify exact SHA-512 cryptographic integrity hashes.',
            'Audit dependencies regularly using `npm audit` or OSV-Scanner and apply security patches promptly.',
            'Verify package names carefully before installing to avoid typosquatting, and disable arbitrary lifecycle scripts (`--ignore-scripts`) when appropriate.',
            'Generate a CycloneDX or SPDX SBOM as part of release artifacts.'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting `package-lock.json` Integrity Hashes',
          example: 'Open `server/package-lock.json` or `client/package-lock.json` and inspect any package entry. Notice the `"integrity": "sha512-..."` field—this cryptographic digest guarantees that the tarball downloaded from the registry matches the exact bytes recorded when the lockfile was created.',
          scenarioTitle: 'Real-World Scenario: Rapid Log4Shell (CVE-2021-44228) Triage with SBOMs',
          scenario: 'When the critical Log4j vulnerability was disclosed in December 2021, organizations with up-to-date SBOMs queried their inventory and identified every affected service in minutes, whereas organizations without SBOMs spent weeks scanning filesystems manually.',
          takeaways: [
            'Your application is only as secure as the transitive open-source dependencies it imports.',
            'Lockfiles (`package-lock.json`) with SHA-512 integrity hashes ensure reproducible, tamper-resistant builds.',
            'SBOMs (CycloneDX / SPDX) provide immediate visibility when new supply-chain vulnerabilities emerge.'
          ],
          references: [
            'NTIA / CISA Minimum Elements for a Software Bill of Materials (SBOM)',
            'OWASP Dependency-Check & CycloneDX Specification (cyclonedx.org)'
          ]
        }
      ]
    }
  ]
}
