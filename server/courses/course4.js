export const course4 = {
  title: 'Web Application Security',
  category: 'Web & API Security',
  level: 'Intermediate',
  duration: '8 hours',
  thumbnail: 'web-security',
  status: 'Published',
  description: 'Deep dive into the OWASP Top 10 and modern browser security mechanisms: Broken Access Control (IDOR), SQL/NoSQL Injection, Cross-Site Scripting (XSS), Content Security Policy (CSP), CSRF, SameSite cookies, JWT security, and Server-Side Request Forgery (SSRF).',
  objectives: [
    'Analyze the HTTP request/response lifecycle, Same-Origin Policy (SOP), and Cross-Origin Resource Sharing (CORS).',
    'Identify and remediate OWASP Top 10 risks including Broken Access Control (A01), Injection (A03), and Security Misconfiguration (A05).',
    'Prevent Reflected, Stored, and DOM-based Cross-Site Scripting (XSS) using context-aware encoding and Content Security Policy (CSP).',
    'Secure web sessions, cookies (`HttpOnly`, `Secure`, `SameSite`), and JSON Web Tokens (JWTs) against hijacking and CSRF.',
    'Defend APIs against Broken Object Level Authorization (BOLA/IDOR), SSRF, and unrestricted file upload vulnerabilities.',
    'Configure defensive HTTP security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `Frame-Options`, `Referrer-Policy`).'
  ],
  resources: [
    'OWASP Top 10:2021 — The Ten Most Critical Web Application Security Risks',
    'OWASP API Security Top 10 (2023)',
    'PortSwigger Web Security Academy Documentation',
    'MDN Web Docs: Web Security & HTTP Security Headers'
  ],
  assignments: [
    {
      title: 'Conduct an OWASP Top 10 Security Audit & Remediation Report on a Sample Web API',
      problem: 'A junior developer built a student assignment portal API with four endpoints: `GET /api/submissions/:id` (returns any submission by ID without checking `user_id`), `GET /api/search?q=` (concatenates `q` into SQL), a profile bio field rendered via `dangerouslySetInnerHTML`, and a CORS policy set to `origin: "*"` with credentials.',
      objectives: [
        'Map each flaw in the sample application to its exact OWASP Top 10 (2021) category and CWE ID.',
        'Explain the technical root cause and potential business impact of each vulnerability.',
        'Write secure replacement Node.js/Express and React code that eliminates all four vulnerabilities.'
      ],
      instructions: [
        'Document each of the four vulnerabilities with its OWASP Top 10 ID (e.g., A01:2021 Broken Access Control / IDOR, A03:2021 Injection / SQLi & XSS, A05:2021 Security Misconfiguration).',
        'Write the fixed Express route for `GET /api/submissions/:id` enforcing object-level ownership (`WHERE id = ? AND user_id = ?`).',
        'Write the parameterized SQL search query and explain why React default JSX escaping + a strict `Content-Security-Policy` header neutralizes the Stored XSS vector.',
        'Provide a recommended HTTP security response header block (`Helmet` configuration).'
      ],
      deliverables: 'A 4-finding vulnerability audit table (OWASP category, CWE, impact) and remediated Express/React code snippets.'
    }
  ],
  modules: [
    {
      number: 1,
      title: 'Web Architecture, Same-Origin Policy & CORS',
      lessons: [
        {
          title: 'HTTP State Management, Cookies & the Same-Origin Policy (SOP)',
          duration: '15 min',
          videoTitle: 'Same Origin Policy explained | what is Same Origin policy?',
          videoChannel: 'Jan Goebel',
          videoUrl: 'https://www.youtube.com/watch?v=-BUMW6HbYgc',
          intro: 'The web browser executes untrusted code from dozens of different websites simultaneously in separate tabs. The Same-Origin Policy (SOP) is the foundational sandbox of the web browser that prevents a malicious script on one tab from reading your private data on another tab.',
          objectives: [
            'Define an Origin as the exact tuple of `(scheme, hostname, port)`.',
            'Explain what the Same-Origin Policy restricts (cross-origin DOM/fetch reads) vs what it traditionally permits (cross-origin links, form submissions, and image/script loads).',
            'Secure HTTP cookies using `HttpOnly`, `Secure`, `SameSite`, and `__Host-` prefixes.'
          ],
          concepts: 'Two URLs share the same origin only if their protocol scheme (`https`), hostname (`app.example.com`), and port (`443`) match identically. Under SOP, JavaScript on `https://evil.example` cannot read the response of a `fetch()` to `https://bank.example`. However, browsers automatically attach cookies to cross-origin requests unless controlled by `SameSite` attributes—which is why cookie hardening is critical.',
          terminology: [
            ['Origin', 'Tuple of `(scheme, host, port)` — e.g., `http://localhost:5173` and `http://localhost:5000` are two different origins because their ports differ!'],
            ['Same-Origin Policy (SOP)', 'Browser security mechanism restricting how a document or script loaded from one origin can interact with resources from another origin.'],
            ['HttpOnly Cookie Flag', 'Prevents client-side JavaScript (`document.cookie`) from accessing the cookie, mitigating session theft via XSS.'],
            ['SameSite Cookie Attribute', '`Strict` or `Lax` setting controlling whether cookies are sent with cross-site requests to defend against CSRF.']
          ],
          stepsTitle: 'Comparing Two URLs for Same-Origin Equivalence',
          steps: [
            'Compare the scheme (`http://` vs `https://`) — if different, they are cross-origin.',
            'Compare the exact ASCII hostname (`www.example.com` vs `api.example.com`) — if different, they are cross-origin.',
            'Compare the explicit or default port (`:5173` vs `:5000`) — if different, they are cross-origin.',
            'Configure a dev proxy (like Vite `/api` proxy) or explicit CORS headers when legitimate cross-origin API communication is required.'
          ],
          exampleTitle: 'Practical Lab Activity: Why `localhost:5173` to `localhost:5000` Triggers CORS',
          example: 'Because port `5173` and port `5000` differ in the port component of `(scheme, host, port)`, browsers treat them as distinct origins. Routing `/api` through Vite proxy (`client/vite.config.js`) keeps requests on the same origin (`http://localhost:5173/api/*`), avoiding cross-origin friction.',
          scenarioTitle: 'Real-World Scenario: Session Cookie Theft Blocked by HttpOnly',
          scenario: 'A web app suffers a minor XSS bug through a third-party widget. Because the session cookie was set with `Set-Cookie: __Host-sid=...; Secure; HttpOnly; SameSite=Lax; Path=/`, `document.cookie` returns an empty string to the injected script, preventing raw cookie exfiltration.',
          takeaways: [
            'An Origin consists of exact scheme + host + port.',
            'The Same-Origin Policy blocks cross-origin reads, which is why Cross-Site Scripting (XSS) is so dangerous—XSS runs inside the trusted origin.',
            'Session cookies should always use `Secure`, `HttpOnly`, and `SameSite=Lax` or `Strict`.'
          ],
          references: [
            'RFC 6454: The Web Origin Concept',
            'MDN Web Docs: Same-origin policy'
          ]
        },
        {
          title: 'Cross-Origin Resource Sharing (CORS) & Misconfigurations',
          duration: '15 min',
          videoTitle: 'CORS in 100 Seconds',
          videoChannel: 'Fireship',
          videoUrl: 'https://www.youtube.com/watch?v=4KHiSt0oLJ0',
          intro: 'Modern Single-Page Applications (SPAs) often need controlled cross-origin access to APIs. Cross-Origin Resource Sharing (CORS) uses HTTP headers to relax the Same-Origin Policy safely—but misconfiguring CORS by reflecting arbitrary origins can expose private user data to any website.',
          objectives: [
            'Distinguish between Simple Requests and Preflighted (`OPTIONS`) CORS requests.',
            'Explain the role of `Access-Control-Allow-Origin`, `Access-Control-Allow-Credentials`, and `Access-Control-Allow-Headers`.',
            'Avoid dangerous CORS misconfigurations such as reflecting arbitrary `Origin` headers with `Credentials: true`.'
          ],
          concepts: 'When JavaScript sends a JSON `POST` request (`Content-Type: application/json`) or includes an `Authorization: Bearer` header across origins, the browser first sends an `OPTIONS` preflight request with `Origin` and `Access-Control-Request-Headers`. The server must respond with an explicit allowlisted `Access-Control-Allow-Origin` before the browser sends the actual request.',
          terminology: [
            ['CORS Preflight (`OPTIONS`)', 'Browser handshake request asking the server whether a cross-origin request with custom headers/methods is permitted.'],
            ['Origin Reflection Bug', 'Vulnerability where a server blindly copies whatever `Origin` header the client sends into `Access-Control-Allow-Origin` along with `Allow-Credentials: true`.'],
            ['Null Origin Bypass', 'Allowing `Access-Control-Allow-Origin: null`, which can be triggered by attacker-controlled sandboxed `iframe` elements.'],
            ['Vary: Origin', 'HTTP caching header ensuring CDN/browser caches do not serve a CORS response meant for one origin to another origin.']
          ],
          stepsTitle: 'Configuring Safe CORS Policies in Express',
          steps: [
            'Maintain an explicit allowlist of trusted frontend origins (`process.env.CLIENT_ORIGIN` and local dev loopback origins).',
            'Never dynamically reflect arbitrary `req.headers.origin` values when `credentials: true` is enabled.',
            'Never allow `Origin: null` in production CORS checks.',
            'Restrict `allowedHeaders` and `methods` to only those required by the API.'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting CORS Origin Validation in AccessEase',
          example: 'Check `server/index.js` lines 18–26: the CORS origin callback checks `!origin || origin === allowedOrigin || /^https?:\\/\\/(localhost|127\\.0\\.0\\.1)(:\\d+)?$/.test(origin)`—permitting local development ports while rejecting untrusted external domains.',
          scenarioTitle: 'Real-World Scenario: Cryptocurrency Exchange CORS Reflection Flaw',
          scenario: 'An exchange configured its API to reflect any `Origin` header with `Access-Control-Allow-Credentials: true` to "fix" a developer CORS error. If a logged-in user visited a malicious blog, JavaScript on that blog could fetch the user private API keys directly from the exchange.',
          takeaways: [
            'CORS is a controlled relaxation of the browser Same-Origin Policy, not a replacement for server-side authentication.',
            'Never combine arbitrary origin reflection with `Access-Control-Allow-Credentials: true`.',
            'Same-origin reverse proxying (`/api`) avoids cross-origin exposure altogether.'
          ],
          references: [
            'PortSwigger Web Security Academy: Cross-Origin Resource Sharing (CORS)',
            'Fetch Living Standard: CORS Protocol'
          ]
        }
      ]
    },
    {
      number: 2,
      title: 'Broken Access Control & IDOR (OWASP A01)',
      lessons: [
        {
          title: 'Horizontal & Vertical Privilege Escalation (IDOR / BOLA)',
          duration: '20 min',
          videoTitle: 'Broken Access Control - Lab #11 Insecure direct object references | Short Version',
          videoChannel: 'Rana Khalil',
          videoUrl: 'https://www.youtube.com/watch?v=EaMWR5Cmjkg',
          intro: 'Broken Access Control (OWASP Top 10 A01:2021 and API1:2023 Broken Object Level Authorization) is the #1 most common and impactful web application vulnerability. It occurs when an application verifies that a user is logged in, but fails to verify whether that user owns or is authorized to act on the requested resource ID.',
          objectives: [
            'Distinguish between Horizontal Privilege Escalation (accessing another peer user data via IDOR/BOLA) and Vertical Privilege Escalation (accessing admin functions).',
            'Enforce object-level ownership checks in every database query using the authenticated session `req.user.id`.',
            'Ensure administrative endpoints verify role claims on the server side.'
          ],
          concepts: 'Insecure Direct Object Reference (IDOR), also called Broken Object Level Authorization (BOLA), happens when an endpoint accepts a record identifier (e.g., `/api/lessons/5` or `/api/invoices/1042`) and queries `SELECT * FROM invoices WHERE id = ?` without scoping the query to `AND user_id = ?` (from the server-verified token). Replacing numeric IDs with UUIDs slows enumeration, but true remediation requires scoping every database query to the authenticated principal.',
          terminology: [
            ['IDOR / BOLA', 'Insecure Direct Object Reference / Broken Object Level Authorization — accessing or modifying another user record by changing an ID parameter.'],
            ['Horizontal Privilege Escalation', 'Accessing resources belonging to another user of the same role (e.g., Student A reading Student B private progress).'],
            ['Vertical Privilege Escalation', 'A lower-privileged user (Student) executing actions reserved for a higher role (Administrator).'],
            ['Function-Level Access Control', 'Middleware verifying that the authenticated user role is authorized to invoke a specific controller or HTTP method.']
          ],
          stepsTitle: 'Preventing IDOR & Broken Access Control in Express Routes',
          steps: [
            'Never trust `user_id` or `role` passed in `req.body`, `req.query`, or `req.params` to identify the caller—always use `req.user.id` from the verified session/JWT.',
            'Include ownership predicates directly in SQL queries (`JOIN enrollments e ON e.course_id=c.id WHERE l.id=? AND e.user_id=?`).',
            'Attach explicit role-checking middleware (`admin`) to all administrative routes (`/api/admin/*`).',
            'Write automated negative tests verifying User A cannot read or mutate User B resources.'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting Enrollment-Scoped Lesson Access in AccessEase',
          example: 'Examine `GET /api/lessons/:id` in `server/index.js`:\n`SELECT l.*, c.title courseTitle FROM lessons l JOIN courses c ON c.id=l.course_id JOIN enrollments e ON e.course_id=c.id WHERE l.id=? AND e.user_id=? AND c.status="Published"`\nNotice how the query checks lesson ID, published course status, AND that `req.user.id` is enrolled in that course!',
          scenarioTitle: 'Real-World Scenario: Exposed Financial Statements via Sequential Document IDs',
          scenario: 'A web portal serves PDF statements at `/api/statements/88412`. Because the backend only checked for a valid login cookie and not whether statement `88412` belonged to the logged-in account, iterating integers exposed millions of customer records.',
          takeaways: [
            'Authentication proves who you are; Authorization proves what you are allowed to touch.',
            'UUIDs are not access control—every query for user-scoped data must bind `req.user.id` from the server session.',
            'Both object-level (IDOR) and function-level (Admin) checks must be enforced on the server.'
          ],
          references: [
            'OWASP Top 10:2021 A01 — Broken Access Control',
            'OWASP API Security Top 10 2023 — API1: Broken Object Level Authorization'
          ]
        },
        {
          title: 'Draft Content Isolation, Path Traversal & Safe File Handling',
          duration: '15 min',
          videoTitle: 'Directory Traversal | Complete Guide',
          videoChannel: 'Rana Khalil',
          videoUrl: 'https://www.youtube.com/watch?v=6z49dU1HVgI',
          intro: 'Beyond user-to-user IDOR, applications must also enforce state-based access controls (such as isolating unpublished `Draft` courses from students) and prevent filesystem Path Traversal when serving or accepting files.',
          objectives: [
            'Enforce publication-state filtering (`status = "Published"`) across all student-facing catalog, course, and lesson endpoints.',
            'Prevent Path Traversal (`../`) by avoiding user-supplied filenames in filesystem calls.',
            'Validate file uploads using server-side MIME/magic-byte inspection and random UUID storage names.'
          ],
          concepts: 'In a learning management system, instructors and administrators prepare courses in `Draft` status before publishing them. If student endpoints query `SELECT * FROM courses WHERE id = ?` without checking `AND status = \'Published\'`, students can guess the course ID and view draft material prematurely. Similarly, if an endpoint reads files via `fs.readFile(path.join(uploadDir, req.query.file))`, an input of `../../server/.env` escapes the directory unless canonical path containment is verified.',
          terminology: [
            ['State-Based Access Control', 'Restricting resource visibility based on workflow state (e.g., `Published` vs `Draft`, `active` vs `suspended`).'],
            ['Path Traversal (CWE-22)', 'Using `../` dot-dot-slash sequences to read or write files outside the intended directory root.'],
            ['Magic Bytes (File Signature)', 'Leading bytes of a file (e.g., `89 50 4E 47` for PNG, `25 50 44 46` for PDF) identifying its true format regardless of extension.'],
            ['Content-Disposition: attachment', 'HTTP header forcing the browser to download a file rather than rendering potentially executable HTML/SVG inline.']
          ],
          stepsTitle: 'Enforcing Draft Isolation & Filesystem Containment',
          steps: [
            'Ensure every non-admin SQL query on courses and lessons includes `WHERE status = \'Published\'`.',
            'Allow administrators to toggle course status between `Draft` and `Published` via a protected `/api/admin/*` endpoint.',
            'Never pass raw user strings into `fs.readFileSync`; map IDs from the database or verify `resolvedPath.startsWith(allowedBaseDir + path.sep)`.',
            'Store user uploads outside the web root with generated UUID filenames.'
          ],
          exampleTitle: 'Practical Lab Activity: Verifying Draft Isolation in AccessEase',
          example: 'In AccessEase, when an Administrator sets a course status to `Draft`, `/api/admin/courses` still lists it with a `Draft` badge for management, while `/api/courses`, `/api/courses/:id`, and `/api/lessons/:id` filter by `c.status = \'Published\'`, keeping draft courses completely hidden from students.',
          scenarioTitle: 'Real-World Scenario: SVG Upload Leading to Stored XSS',
          scenario: 'An application allows users to upload profile pictures and checks only that the Content-Type starts with `image/`. Because `.svg` files are valid XML (`image/svg+xml`) that can contain `<script>` tags, serving the SVG inline from the main origin executes arbitrary JavaScript in visitors browsers.',
          takeaways: [
            'Visibility rules (`Published` vs `Draft`) must be enforced in both list endpoints and individual detail/action endpoints.',
            'Never trust client-provided filenames or `Content-Type` headers without server-side validation.',
            'Canonical path checks (`path.resolve` + prefix check) stop directory traversal attacks.'
          ],
          references: [
            'OWASP File Upload Cheat Sheet',
            'CWE-22: Improper Limitation of a Pathname to a Restricted Directory'
          ]
        }
      ]
    },
    {
      number: 3,
      title: 'Cross-Site Scripting (XSS) & Content Security Policy (CSP)',
      lessons: [
        {
          title: 'Reflected, Stored & DOM-Based Cross-Site Scripting (XSS)',
          duration: '20 min',
          videoTitle: 'Cracking Websites with Cross Site Scripting - Computerphile',
          videoChannel: 'Computerphile',
          videoUrl: 'https://www.youtube.com/watch?v=L5l9lSnNMxg',
          intro: 'Cross-Site Scripting (XSS) occurs when an application renders untrusted data in a browser page without proper context-aware output encoding or sanitization—allowing an attacker to execute arbitrary JavaScript inside another user browser session.',
          objectives: [
            'Compare Reflected XSS, Stored (Persistent) XSS, and DOM-based XSS.',
            'Explain how React automatic JSX text escaping prevents standard HTML injection—and which React sinks remain dangerous.',
            'Sanitize rich HTML safely using DOMPurify when formatted markup is required.'
          ],
          concepts: 'In **Reflected XSS**, a payload in a URL parameter is echoed immediately in the server response. In **Stored XSS**, the payload is saved in a database (e.g., a course comment or student name) and executes in the browser of every user or admin who views that page. In **DOM-based XSS**, client-side JavaScript reads an untrusted source (`location.search`, `location.hash`) and writes it into an unsafe DOM sink (`element.innerHTML`, `document.write`, `window.location = "javascript:..."`).',
          terminology: [
            ['Stored XSS', 'Persistent script injection stored in the backend database and served to future visitors or administrators.'],
            ['DOM-Based XSS', 'XSS where the vulnerability exists entirely in client-side code passing data from a DOM source to a DOM sink.'],
            ['Context-Aware Output Encoding', 'Converting special characters (`&`, `<`, `>`, `"`, `\'`) into safe HTML entities (`&lt;`, `&gt;`) before rendering.'],
            ['Dangerous React Sinks', '`dangerouslySetInnerHTML`, `href="javascript:..."`, and unvalidated `iframe srcdoc` bypass React default escaping.']
          ],
          stepsTitle: 'Eliminating XSS Vectors in React & Express Applications',
          steps: [
            'Render dynamic variables inside standard JSX curly braces (`{lesson.title}`) so React automatically escapes HTML characters.',
            'Never use `dangerouslySetInnerHTML` on untrusted strings without sanitizing through `DOMPurify.sanitize()`.',
            'Validate all dynamic URLs rendered in `<a href={url}>` or `<iframe src={url}>` to ensure the protocol is explicitly `https:` or `http:` (blocking `javascript:` and `data:` URIs).',
            'Set `Content-Type: application/json; charset=utf-8` on API responses so browsers never sniff JSON responses as HTML.'
          ],
          exampleTitle: 'Practical Lab Activity: Safe Markdown-Like Rendering in AccessEase',
          example: 'Look at how AccessEase renders lesson content in `client/src/App.jsx`: instead of passing raw HTML to `dangerouslySetInnerHTML`, it splits paragraphs and renders semantic React elements (`<h2>`, `<p>`, `<ul>`, `<li>`) where every text node is safely escaped by React!',
          scenarioTitle: 'Real-World Scenario: Blind Stored XSS Against an Admin Console',
          scenario: 'An attacker registers a student account with the name `<img src=x onerror=fetch(...)>`. On the student own dashboard nothing dangerous happens if escaped, but if the Administrator console renders student names using `innerHTML`, the payload steals the Administrator session as soon as the admin opens the student list.',
          takeaways: [
            'React JSX `{variable}` escapes HTML text nodes automatically, but `href="javascript:..."` and `dangerouslySetInnerHTML` are NOT escaped.',
            'Always validate external video or resource links to ensure they use `https://`.',
            'Combine safe output encoding with a strict Content Security Policy (CSP) for defense-in-depth.'
          ],
          references: [
            'OWASP Cross Site Scripting Prevention Cheat Sheet',
            'PortSwigger Web Security Academy: Cross-Site Scripting (XSS)'
          ]
        },
        {
          title: 'Content Security Policy (CSP) & Defensive HTTP Headers',
          duration: '15 min',
          videoTitle: 'Content Security Policy (CSP) | What is the difference between CORS and CSP?',
          videoChannel: 'Tech Forum',
          videoUrl: 'https://www.youtube.com/watch?v=ryYVW3-kGE0',
          intro: 'What if an output encoding mistake slips into production? Defensive HTTP response headers—led by Content Security Policy (CSP)—instruct the browser to block inline script execution, restrict where scripts and connections can be loaded from, and prevent clickjacking.',
          objectives: [
            'Configure a strong `Content-Security-Policy` header using directives (`default-src`, `script-src`, `frame-ancestors`, `object-src`).',
            'Prevent Clickjacking (UI Redressing) with `frame-ancestors` and `X-Frame-Options`.',
            'Understand `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.'
          ],
          concepts: 'Content Security Policy (CSP) is a declarative browser allowlist sent via the `Content-Security-Policy` HTTP response header. When a CSP specifies `default-src \'self\'; object-src \'none\'; base-uri \'self\'; frame-ancestors \'none\'` (and avoids `\'unsafe-inline\'` and `\'unsafe-eval\'` in `script-src`), the browser refuses to execute injected inline `<script>` tags, inline event handlers (`onerror=`), or unauthorized external scripts.',
          terminology: [
            ['Content-Security-Policy (CSP)', 'HTTP header defining trusted sources for scripts, styles, images, frames, and network connections.'],
            ['Clickjacking (UI Redressing)', 'Tricking a user into clicking a hidden transparent `iframe` overlaid on top of a decoy button.'],
            ['MIME Sniffing (`nosniff`)', '`X-Content-Type-Options: nosniff` prevents the browser from guessing and executing a text/image file as JavaScript or HTML.'],
            ['CSP Nonce / Hash', 'Cryptographic per-request random nonce (`script-src \'nonce-...\'; \'strict-dynamic\'`) allowing only specific authorized inline scripts.']
          ],
          stepsTitle: 'Implementing Essential Security Headers in Web Applications',
          steps: [
            'Send `X-Content-Type-Options: nosniff` on all responses to prevent MIME-confusion attacks.',
            'Send `X-Frame-Options: DENY` and CSP `frame-ancestors \'none\'` to block clickjacking.',
            'Send `Referrer-Policy: strict-origin-when-cross-origin` so sensitive URL paths/tokens are not leaked in `Referer` headers.',
            'Deploy a `Content-Security-Policy` restricting `default-src`, `script-src`, `connect-src`, and `frame-src` (e.g., allowing only `https://www.youtube-nocookie.com` for embedded educational videos).'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting Security Headers in Browser DevTools',
          example: 'Open the browser Network tab, click the main document or an `/api/health` request, and inspect the **Response Headers** panel to verify security headers alongside `Content-Type` and `Cache-Control`.',
          scenarioTitle: 'Real-World Scenario: Stopping Magecart Credit Card Skimmers with CSP',
          scenario: 'In Magecart supply-chain attacks, adversaries inject a snippet into a checkout page that exfiltrates typed card numbers to an external domain via `fetch()`. A strict CSP `connect-src \'self\' https://api.stripe.com` blocks the browser from transmitting data to the unauthorized domain.',
          takeaways: [
            'CSP provides a powerful browser-enforced safety net against XSS and unauthorized data exfiltration.',
            '`frame-ancestors \'none\'` and `X-Frame-Options: DENY` protect users against clickjacking.',
            'Use `youtube-nocookie.com` when embedding educational videos to enhance learner privacy.'
          ],
          references: [
            'OWASP HTTP Headers Cheat Sheet & Content Security Policy Cheat Sheet',
            'W3C Content Security Policy Level 3 Specification'
          ]
        }
      ]
    },
    {
      number: 4,
      title: 'Session Security, CSRF & JWT Hardening',
      lessons: [
        {
          title: 'Cross-Site Request Forgery (CSRF) & SameSite Defenses',
          duration: '15 min',
          videoTitle: 'Cross Site Request Forgery - Computerphile',
          videoChannel: 'Computerphile',
          videoUrl: 'https://www.youtube.com/watch?v=vRBihr41JTo',
          intro: 'Cross-Site Request Forgery (CSRF) tricks a victim browser into sending an authenticated state-changing request (such as changing an email address or transferring funds) to a web application where the victim is currently logged in.',
          objectives: [
            'Trace how automatic browser cookie attachment enables Cross-Site Request Forgery.',
            'Compare CSRF defenses: Synchronizer Token Pattern, `SameSite` cookies, custom request headers (`Authorization: Bearer`), and Origin verification.',
            'Understand why GET requests must never perform state-changing mutations.'
          ],
          concepts: 'Traditional cookie-based sessions are vulnerable to CSRF because browsers automatically attach cookies to cross-site `<form method="POST">` submissions. Defenses include: (1) Synchronizer Anti-CSRF Tokens (unpredictable secret token tied to the user session and verified on every POST/PUT/DELETE); (2) `SameSite=Lax` or `Strict` cookies; and (3) Token-based authentication sent in an explicit `Authorization: Bearer <token>` HTTP header—because browsers never automatically attach `Authorization` headers to cross-site requests, and cross-origin JavaScript cannot set custom headers without passing a CORS preflight!',
          terminology: [
            ['CSRF (CWE-352)', 'Cross-Site Request Forgery — forcing an authenticated user browser to submit an unintended state-changing request.'],
            ['Synchronizer Token Pattern', 'Embedding a cryptographically random per-session token in forms/headers that an external site cannot read due to SOP.'],
            ['Safe vs Idempotent HTTP Methods', '`GET` and `HEAD` must be strictly read-only (safe); all state mutations must use `POST`, `PUT`, `PATCH`, or `DELETE`.'],
            ['Bearer Header CSRF Immunity', 'Explicit `Authorization: Bearer` headers are not sent automatically by browsers, inherently preventing ambient-authority CSRF.']
          ],
          stepsTitle: 'Protecting State-Changing Endpoints Against Forged Requests',
          steps: [
            'Ensure `GET` routes never modify database state (never implement `/api/course/delete?id=1` as a GET route!).',
            'For cookie-based sessions, set `SameSite=Lax` or `Strict`, verify the `Origin` header, and require a cryptographic CSRF token.',
            'For Bearer JWT APIs, send the token exclusively via the `Authorization: Bearer` header and restrict CORS origins.',
            'Require re-authentication (current password or MFA) before sensitive account changes.'
          ],
          exampleTitle: 'Practical Lab Activity: Why AccessEase API Requests Resist CSRF',
          example: 'In `client/src/api.js`, Axios attaches `config.headers.Authorization = \`Bearer \${token}\`` and sends `Content-Type: application/json`. A cross-site HTML `<form>` cannot set an `Authorization` header or send `application/json`, and cross-origin `fetch()` is blocked by CORS preflight.',
          scenarioTitle: 'Real-World Scenario: State-Changing GET Link in a Forum Image Tag',
          scenario: 'A forum application implements account logout or post deletion via a `GET` request (`/delete-account?confirm=1`). Another user embeds `<img src="/delete-account?confirm=1">` in a forum post; every user who views the thread inadvertently triggers the GET request.',
          takeaways: [
            'CSRF exploits the browser ambient authority (automatic attachment of cookies).',
            'Never use HTTP `GET` for state-changing actions.',
            'Combining explicit `Authorization` headers (or anti-CSRF tokens) with strict CORS and `SameSite` cookies eliminates CSRF.'
          ],
          references: [
            'OWASP Cross-Site Request Forgery (CSRF) Prevention Cheat Sheet',
            'CWE-352: Cross-Site Request Forgery'
          ]
        },
        {
          title: 'JSON Web Token (JWT) Security & Session Lifecycle',
          duration: '15 min',
          videoTitle: 'What Is JWT and Why Should You Use JWT',
          videoChannel: 'Web Dev Simplified',
          videoUrl: 'https://www.youtube.com/watch?v=7Q17ubqLfaM',
          intro: 'JSON Web Tokens (JWT, RFC 7519) are widely used for stateless API authentication. However, implementation mistakes—such as accepting the `none` algorithm, using weak HMAC secrets, never expiring tokens, or failing to check account status—can completely compromise authentication.',
          objectives: [
            'Analyze the three Base64URL-encoded parts of a JWT: Header, Payload (Claims), and Signature.',
            'Prevent algorithm confusion (`alg: "none"`, RS256-to-HS256) and brute-force secret cracking.',
            'Enforce short token expiration (`exp`) and verify active user status in the database.'
          ],
          concepts: 'A signed JWT (JWS) is **signed, not encrypted**—anyone can Base64URL-decode the payload and read its claims! Therefore, sensitive secrets must never be placed inside a JWT payload. Security depends entirely on verifying the cryptographic signature with a high-entropy secret (`>= 256 bits` for `HS256`) or asymmetric key pair (`RS256`/`EdDSA`), enforcing a short `expiresIn` (`exp` claim, such as `2h`), and checking that the user account is still `active` on the server.',
          terminology: [
            ['JWT Structure', '`header.payload.signature` — three Base64URL-encoded segments separated by dots.'],
            ['Registered Claims', '`sub` (Subject), `iat` (Issued At), `exp` (Expiration Time), `iss` (Issuer), and `aud` (Audience).'],
            ['Algorithm Confusion Attack', 'Tricking a server into accepting an unsigned token (`alg: "none"`) or verifying an HMAC signature using the server public RSA key.'],
            ['Token Revocation / Status Check', 'Verifying in the database that `user.status === "active"` and current role match so suspended users lose access immediately.']
          ],
          stepsTitle: 'Implementing Secure JWT Verification in Node.js',
          steps: [
            'Generate a cryptographically random signing secret of at least 32 bytes (256 bits).',
            'Always set a short expiration window (`expiresIn: "2h"`) when signing tokens.',
            'Always verify tokens with `jwt.verify(token, SECRET)` (never `jwt.decode()`).',
            'Query the user current `status` and `role` from the database in the auth middleware so deactivated accounts or demoted admins take effect immediately.'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting AccessEase `auth` Middleware',
          example: 'Examine `auth` in `server/index.js` line 63:\n`req.user = jwt.verify(token, SECRET); const current = one("SELECT id,name,email,role,status FROM users WHERE id=?", [req.user.id]); if (!current || current.status !== "active") return res.status(401).json({ error: "Account is unavailable" }); req.user = current;`',
          scenarioTitle: 'Real-World Scenario: Revoking Access When an Account Is Suspended',
          scenario: 'In a purely stateless JWT setup that never checks the database, a suspended user or former administrator can continue using their existing JWT until it expires hours or days later. Checking `status === "active"` in the `auth` middleware revokes access on the very next request.',
          takeaways: [
            'JWT payloads are Base64URL-encoded (readable by anyone), NOT encrypted.',
            'Never use `jwt.decode()` for authentication; always verify the signature and expiration with `jwt.verify()`.',
            'Combining short-lived JWTs with a lightweight server-side user status check gives instant revocation control.'
          ],
          references: [
            'RFC 7519: JSON Web Token (JWT) & RFC 8725: JWT Best Current Practices',
            'OWASP JSON Web Token Cheat Sheet'
          ]
        }
      ]
    },
    {
      number: 5,
      title: 'Server-Side Request Forgery (SSRF) & API Security',
      lessons: [
        {
          title: 'Server-Side Request Forgery (SSRF, OWASP A10) & Cloud Metadata Protection',
          duration: '15 min',
          videoTitle: 'Server-Side Request Forgery (SSRF) | Complete Guide',
          videoChannel: 'Rana Khalil',
          videoUrl: 'https://www.youtube.com/watch?v=ih5R_c16bKc',
          intro: 'Server-Side Request Forgery (SSRF, OWASP Top 10 A10:2021) occurs when a web application fetches a remote resource (such as a webhook URL, avatar image URL, or PDF preview) using a user-supplied URL without validating the destination IP—allowing attackers to scan internal private networks or steal cloud instance credentials.',
          objectives: [
            'Explain how SSRF turns an application server into an unintended proxy into internal networks (`127.0.0.1`, `10.0.0.0/8`, `169.254.169.254`).',
            'Understand how cloud Instance Metadata Services (IMDSv1 vs IMDSv2) are targeted via SSRF.',
            'Defend against SSRF and DNS rebinding using strict URL allowlists and network egress controls.'
          ],
          concepts: 'In cloud environments (AWS, GCP, Azure), virtual machines can query a link-local metadata IP (`http://169.254.169.254/latest/meta-data/iam/security-credentials/`) to retrieve temporary IAM credentials. If an application accepts a URL from a user and calls `fetch(userUrl)` on the server, an attacker can pass `http://169.254.169.254/...` or `http://127.0.0.1:6379/` to read internal cloud keys or internal Redis services.',
          terminology: [
            ['SSRF (CWE-918)', 'Server-Side Request Forgery — inducing the server-side application to make HTTP requests to an unintended internal or external destination.'],
            ['IMDSv2', 'Instance Metadata Service Version 2 — requires a session-oriented `PUT` request with a custom `X-aws-ec2-metadata-token-ttl-seconds` header to block simple GET SSRF.'],
            ['DNS Rebinding', 'Attack where a domain resolves to a public IP during initial validation, and then immediately resolves to `127.0.0.1` when the HTTP client connects.'],
            ['RFC 1918 Private Ranges', '`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, plus loopback `127.0.0.0/8` and link-local `169.254.0.0/16`.']
          ],
          stepsTitle: 'Defending Against SSRF in Backend Services',
          steps: [
            'Avoid fetching arbitrary user-supplied URLs from the backend whenever possible (e.g., embed trusted video links client-side from an allowlist of domains like `youtube.com`).',
            'If outbound webhooks or URL fetches are required, parse the URL, verify the scheme is `https:`, and validate the domain against a strict allowlist.',
            'Resolve the DNS hostname once, verify the resolved IP is not in loopback, link-local, or RFC 1918 private ranges, and disable automatic HTTP redirects.',
            'Enforce IMDSv2 (`HttpTokens: required`) on all cloud compute instances.'
          ],
          exampleTitle: 'Practical Example: Validating External Video URLs',
          example: 'When storing or rendering external learning video links, verify that the URL parses cleanly via `new URL(videoUrl)`, uses `https:`, and matches an approved educational host (`www.youtube.com`, `youtu.be`, `www.youtube-nocookie.com`).',
          scenarioTitle: 'Real-World Scenario: Capital One 2019 SSRF + Over-Privileged IAM Role',
          scenario: 'In the 2019 breach, an attacker exploited a misconfigured reverse proxy to execute an SSRF request against the EC2 Instance Metadata Service (`169.254.169.254`), retrieving temporary credentials for an over-privileged IAM role. Enforcing IMDSv2 and least-privilege IAM roles prevents this chain.',
          takeaways: [
            'Never let a backend server `fetch()` an unvalidated URL supplied by a client.',
            'Denylisting `"localhost"` is easily bypassed via `127.0.0.1`, `[::1]`, decimal IPs, HTTP redirects, or DNS rebinding.',
            'Cloud instances should always disable IMDSv1 and enforce IMDSv2.'
          ],
          references: [
            'OWASP Top 10:2021 A10 — Server-Side Request Forgery (SSRF)',
            'OWASP Server-Side Request Forgery Prevention Cheat Sheet'
          ]
        },
        {
          title: 'REST & GraphQL API Security (OWASP API Top 10)',
          duration: '15 min',
          videoTitle: 'OWASP API Security Top 10 Course – Secure Your Web Apps',
          videoChannel: 'freeCodeCamp.org',
          videoUrl: 'https://www.youtube.com/watch?v=YYe0FdfdgDU',
          intro: 'Modern web and mobile applications are powered by JSON REST and GraphQL APIs. Unlike traditional server-rendered pages, APIs expose underlying data models and business workflows directly to clients, requiring dedicated API security controls.',
          objectives: [
            'Review the OWASP API Security Top 10 (BOLA, Broken Authentication, Broken Object Property Level Authorization, Unrestricted Resource Consumption).',
            'Prevent Excessive Data Exposure by explicitly projecting safe database columns (`SELECT id, name, email, role`).',
            'Enforce rate limiting, pagination, and payload size quotas on all API routes.'
          ],
          concepts: 'Broken Object Property Level Authorization (API3:2023) combines two common API bugs: **Excessive Data Exposure** (returning an entire database user row including `password_hash` and relying on the frontend to ignore sensitive fields) and **Mass Assignment** (allowing a client to overwrite read-only properties like `role` or `status`). Every API query must explicitly project only the columns permitted for the caller role.',
          terminology: [
            ['Excessive Data Exposure', 'Returning sensitive database columns in API JSON responses that the client UI does not display—visible in browser DevTools Network tab.'],
            ['BOPLA (API3:2023)', 'Broken Object Property Level Authorization — failing to restrict which object properties a user can read or write.'],
            ['Unrestricted Resource Consumption (API4:2023)', 'Missing limits on request rate, payload size, pagination depth, or GraphQL query nesting.'],
            ['BFLA (API5:2023)', 'Broken Function Level Authorization — failing to restrict administrative or privileged API endpoints by role.']
          ],
          stepsTitle: 'Hardening REST API Endpoints',
          steps: [
            'Never run `SELECT * FROM users` and return the raw row in an API response; project explicit safe columns (`SELECT id, name, email, role`).',
            'Enforce `express.json({ limit: "1mb" })` and endpoint-specific rate limiting (`express-rate-limit`).',
            'Ensure student endpoints never return other students data and admin student lists exclude `password_hash` and private preferences.',
            'Return consistent HTTP status codes (`400`, `401`, `403`, `404`, `409`, `429`, `500`) with structured JSON error messages.'
          ],
          exampleTitle: 'Practical Lab Activity: Auditing `/api/admin/students` Column Projection',
          example: 'Examine `/api/admin/students` in `server/index.js`:\n`SELECT u.id, u.name, u.email, u.status, (SELECT COUNT(*) FROM enrollments e WHERE e.user_id=u.id) enrollments, (SELECT COUNT(*) FROM progress p WHERE p.user_id=u.id AND p.completed=1) completed FROM users u WHERE u.role=\'student\'`\nNotice that `password_hash` and the `preferences` table are completely excluded from the query!',
          scenarioTitle: 'Real-World Scenario: Password Hashes Leaked in Public Profile JSON',
          scenario: 'A social app displays only a username and avatar on screen, but its `/api/users/:id` endpoint serializes the entire ORM User object into JSON. Anyone opening Chrome DevTools > Network sees the target user email, phone number, and password hash.',
          takeaways: [
            'Always assume users and attackers are inspecting raw JSON responses in the browser Network tab.',
            'Explicit SQL column selection (`SELECT id, name, email...`) prevents Excessive Data Exposure.',
            'Rate limits and body size limits protect API availability against automated abuse.'
          ],
          references: [
            'OWASP API Security Top 10 2023 (owasp.org/API-Security)',
            'NIST SP 800-204: Security Strategies for Microservices-based Application Systems'
          ]
        }
      ]
    },
    {
      number: 6,
      title: 'Web Security Testing, Auditing & Hardening',
      lessons: [
        {
          title: 'Methodology for Authorized Web Application Security Assessments',
          duration: '15 min',
          videoTitle: 'Ethical Hacking 101: Web App Penetration Testing - a full course for beginners',
          videoChannel: 'freeCodeCamp.org',
          videoUrl: 'https://www.youtube.com/watch?v=2_lswM1S264',
          intro: 'How do security engineers systematically verify that a web application is resilient before release? The OWASP Web Security Testing Guide (WSTG) provides a structured, repeatable testing methodology covering configuration, authentication, authorization, session management, and input validation.',
          objectives: [
            'Structure an authorized web security review using the OWASP Web Security Testing Guide (WSTG) categories.',
            'Use browser Developer Tools and intercepting proxies (OWASP ZAP / Burp Suite) in a local lab environment.',
            'Document findings with clear reproduction steps, CVSS v3.1/v4.0 severity scores, and remediation code.'
          ],
          concepts: 'An effective web security assessment combines black-box dynamic testing with white-box source code inspection. Because client-side UI controls (disabled buttons, hidden links, React route guards) exist only in the browser, testers inspect the actual HTTP requests sent to the server and verify how the backend responds when requests are replayed with unauthenticated, Student, or Administrator tokens.',
          terminology: [
            ['OWASP WSTG', 'Web Security Testing Guide — comprehensive open-source framework for testing web application and API security controls.'],
            ['Intercepting Proxy', 'Local debugging proxy (OWASP ZAP, Burp Suite) that allows security engineers to inspect and modify HTTP requests from their own test browser.'],
            ['CVSS', 'Common Vulnerability Scoring System — standardized 0.0–10.0 severity score based on Attack Vector, Complexity, Privileges Required, User Interaction, and CIA Impact.'],
            ['Differential Authorization Testing', 'Replaying an API request across Admin, Student A, Student B, and Unauthenticated contexts to verify access control boundaries.']
          ],
          stepsTitle: 'Executing an Authorization Matrix Verification Test',
          steps: [
            'List all API endpoints and their required privilege level (Public, Authenticated Student, Administrator).',
            'Test each protected endpoint without an `Authorization` header and verify it returns `HTTP 401`.',
            'Test each `/api/admin/*` endpoint using a valid `Student` JWT and verify it returns `HTTP 403`.',
            'Test student-specific endpoints (such as `/api/lessons/:id` for an unenrolled course) and verify the server blocks access with `HTTP 404` or `403`.'
          ],
          exampleTitle: 'Practical Lab Activity: Using Browser DevTools to Verify Server-Side AuthZ',
          example: 'While logged in as a Student in AccessEase, open Browser DevTools Console and test whether the backend blocks admin endpoints even if called directly. The server `admin` middleware checks `req.user.role === "admin"` and returns `403 {"error": "Administrator access required"}`.',
          scenarioTitle: 'Real-World Scenario: Relying Only on Frontend Route Hiding',
          scenario: 'A team hides the `/admin` link in the React sidebar for non-admin users, but forgets to add role verification middleware to the backend `DELETE /api/admin/courses/:id` endpoint. An authorization matrix test catches this immediately before launch.',
          takeaways: [
            'Frontend route guards (`user.role === "admin"`) are for user experience; backend middleware is what enforces security.',
            'Differential testing across roles (Unauthenticated, Student A, Student B, Admin) is the fastest way to catch Broken Access Control.',
            'Every security finding should include both a minimal reproduction and a concrete code fix.'
          ],
          references: [
            'OWASP Web Security Testing Guide (WSTG) v4.2',
            'FIRST CVSS v3.1 / v4.0 Specification'
          ]
        },
        {
          title: 'Production Web Application Hardening Checklist (OWASP ASVS)',
          duration: '15 min',
          videoTitle: 'OWASP ASVS 4.0',
          videoChannel: 'CyberSecurityTV',
          videoUrl: 'https://www.youtube.com/watch?v=BA2CBHgD6Go',
          intro: 'Whereas the OWASP Top 10 highlights common mistakes to avoid, the OWASP Application Security Verification Standard (ASVS) provides a positive engineering blueprint of measurable security requirements across Levels 1, 2, and 3.',
          objectives: [
            'Understand the three assurance levels of OWASP ASVS (Level 1 Opportunistic, Level 2 Standard, Level 3 Critical).',
            'Perform a pre-deployment security readiness check across Authentication, Session Management, Access Control, Validation, and Cryptography.',
            'Maintain continuous security hygiene after go-live.'
          ],
          concepts: 'OWASP ASVS organizes testable requirements into 14 chapters (Architecture, Authentication, Session Management, Access Control, Validation/Sanitization/Encoding, Stored Cryptography, Error Handling/Logging, Data Protection, Communications, Malicious Code, Business Logic, Files/Resources, API, and Configuration). ASVS Level 1 is designed for all applications; Level 2 is the standard for applications handling sensitive data; Level 3 is for critical financial, medical, or defense systems.',
          terminology: [
            ['OWASP ASVS', 'Application Security Verification Standard — comprehensive checklist of security requirements for architects, developers, and testers.'],
            ['Defense-in-Depth Verification', 'Confirming that multiple overlapping controls protect critical assets (e.g., parameterized SQL + input validation + least privilege).'],
            ['Security Regression Suite', 'Automated tests that run on every build to ensure previously fixed vulnerabilities are never reintroduced.'],
            ['Hardening Baseline', 'Standardized checklist verified before any application enters production.']
          ],
          stepsTitle: 'Pre-Deployment Web Security Checklist',
          steps: [
            'Authentication & Passwords: Bcrypt/Argon2id hashing (cost >= 10–12), rate limiting on `/login` and `/register`, no hardcoded or publicly displayed credentials.',
            'Session & Access Control: Signed JWTs with expiration, server-side `status === "active"` and role verification on every protected route.',
            'Data & Injection Safety: Parameterized SQL queries everywhere, safe JSX rendering, strict schema/bounds validation on all inputs.',
            'Transport & Headers: HTTPS/TLS 1.3 in production, restricted CORS allowlist, body size limits (`1mb`), and generic `500` error responses.'
          ],
          exampleTitle: 'Practical Lab Activity: Verifying AccessEase Against OWASP ASVS Controls',
          example: 'Review how AccessEase satisfies key ASVS controls:\n- **V2 Authentication**: `bcrypt` hashing + `express-rate-limit` on `/api/auth/*`\n- **V3 Session**: Signed JWT with `2h` expiration + active user DB check\n- **V4 Access Control**: `auth` and `admin` middlewares + enrollment-scoped lesson queries\n- **V5 Validation**: Parameterized SQLite queries + numeric clamping and enum allowlists.',
          scenarioTitle: 'Real-World Scenario: Preventing Regression During Feature Expansion',
          scenario: 'When adding new features (like practical assignments or admin lesson editing), using an ASVS checklist ensures new endpoints receive the exact same `auth`/`admin` middleware, parameterized SQL, and input validation as existing routes.',
          takeaways: [
            'OWASP Top 10 is an awareness document; OWASP ASVS is an actionable engineering specification.',
            'Every new API route added to an application must go through the same authentication, authorization, and validation checklist.',
            'Security is a continuous engineering practice maintained across the entire lifecycle of the platform.'
          ],
          references: [
            'OWASP Application Security Verification Standard (ASVS) v4.0.3',
            'OWASP Cheat Sheet Series (cheatsheetseries.owasp.org)'
          ]
        }
      ]
    }
  ]
}
