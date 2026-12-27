export const course1 = {
  title: 'Cybersecurity Fundamentals',
  category: 'Core Security',
  level: 'Beginner',
  duration: '6 hours',
  thumbnail: 'shield-lock',
  status: 'Published',
  description: 'Master foundational information security principles including the CIA Triad, threat actors, defense-in-depth, applied cryptography, identity and access management (IAM), and NIST governance frameworks.',
  objectives: [
    'Analyze security controls using Confidentiality, Integrity, Availability, Authenticity, and Non-Repudiation.',
    'Classify modern threat actors, attack vectors, and stages of the Cyber Kill Chain and MITRE ATT&CK.',
    'Design multi-layered Defense-in-Depth architectures across physical, technical, and administrative domains.',
    'Select appropriate symmetric, asymmetric, and hashing algorithms for data protection.',
    'Implement Zero Trust Identity and Access Management (IAM) with MFA and RBAC/ABAC models.',
    'Apply NIST Cybersecurity Framework (CSF 2.0) and ISO/IEC 27001 risk management workflows.'
  ],
  resources: [
    'NIST SP 800-12 Rev. 1: An Introduction to Information Security',
    'NIST Cybersecurity Framework (CSF) 2.0 Official Documentation',
    'ISO/IEC 27001:2022 Information Security Management Systems Overview',
    'MITRE ATT&CK Enterprise Matrix (attack.mitre.org)'
  ],
  assignments: [
    {
      title: 'Develop a Defense-in-Depth & IAM Security Control Matrix for a University Portal',
      problem: 'A university student portal stores academic transcripts, financial aid records, and faculty research data. Recent audits revealed single-factor password logins, flat privileges, and unencrypted database backups.',
      objectives: [
        'Map critical data assets to CIA Triad protection priorities.',
        'Design a 3-layer control matrix (Preventive, Detective, Corrective) across Administrative, Technical, and Physical domains.',
        'Define a Role-Based Access Control (RBAC) and Multi-Factor Authentication (MFA) policy.'
      ],
      instructions: [
        'Identify at least four high-value assets in the university portal and rate their Confidentiality, Integrity, and Availability impact (Low/Moderate/High) using FIPS 199 criteria.',
        'Propose specific preventive, detective, and corrective security controls for each asset.',
        'Draft an RBAC permission table covering Student, Faculty, Registrar, and System Administrator roles following the Principle of Least Privilege.',
        'Specify password hashing (Argon2id/bcrypt) and FIDO2/TOTP multi-factor authentication requirements.'
      ],
      deliverables: 'A structured security control matrix table, RBAC role-permission mapping, and a 300-word justification of your cryptographic and authentication choices.'
    }
  ],
  modules: [
    {
      number: 1,
      title: 'Core Security Principles & The CIA Triad',
      lessons: [
        {
          title: 'The CIA Triad, Authenticity & Non-Repudiation',
          duration: '15 min',
          videoTitle: 'The CIA Triad - CompTIA Security+ SY0-701 - 1.2',
          videoChannel: 'Professor Messer',
          videoUrl: 'https://www.youtube.com/watch?v=SBcDGb9l6yo',
          intro: 'Information security is built upon five foundational pillars: Confidentiality, Integrity, Availability (the CIA Triad), alongside Authenticity and Non-Repudiation. Every defensive control, protocol, and policy in cybersecurity maps directly to preserving one or more of these properties.',
          objectives: [
            'Define Confidentiality, Integrity, and Availability in operational engineering terms.',
            'Distinguish between Authenticity and Non-Repudiation in digital transactions.',
            'Balance competing security priorities across financial, healthcare, and academic systems.'
          ],
          concepts: 'Confidentiality prevents unauthorized disclosure of sensitive information using encryption, access control lists (ACLs), and data classification. Integrity guarantees that data and system states cannot be modified undetectably by unauthorized parties, enforced via cryptographic hash functions (SHA-256) and digital signatures. Availability ensures authorized users have timely, reliable access to systems through redundancy, load balancing, and DDoS mitigation.',
          terminology: [
            ['Confidentiality', 'Assurance that information is accessible only to authorized identities or processes.'],
            ['Integrity', 'Protection against improper or undetected modification or destruction of data.'],
            ['Availability', 'Timely and reliable access to and use of information systems by authorized users.'],
            ['Non-Repudiation', 'Cryptographic proof that a specific sender transmitted a message and cannot later deny the action.']
          ],
          stepsTitle: 'How to Evaluate a System Using FIPS 199 Security Categorization',
          steps: [
            'Inventory the information types processed, stored, or transmitted by the target system.',
            'Assess the potential adverse impact (Low, Moderate, High) if Confidentiality, Integrity, or Availability is breached.',
            'Assign the overall system security category using the high-water mark principle.',
            'Select baseline security controls from NIST SP 800-53 matching the impact level.'
          ],
          exampleTitle: 'Practical Lab Activity: Verifying File Integrity with SHA-256',
          example: 'In a local terminal, create a sample configuration file `policy.txt` and compute its SHA-256 digest using `sha256sum policy.txt` (Linux/macOS) or `Get-FileHash policy.txt -Algorithm SHA256` (PowerShell). Modify a single character in the file and recompute the hash to observe the avalanche effect demonstrating integrity verification.',
          scenarioTitle: 'Real-World Scenario: Electronic Health Record (EHR) Integrity Failure',
          scenario: 'In a hospital EHR system, an attacker or software bug alters a patient blood type or medication dosage without detection. While patient privacy (Confidentiality) is always important, an undetected Integrity failure or ransomware Availability outage directly threatens human life.',
          takeaways: [
            'Every security control should explicitly address Confidentiality, Integrity, Availability, or Non-Repudiation.',
            'The high-water mark principle sets system risk according to the highest impact across C, I, and A.',
            'Cryptographic hashes detect tampering but require digital signatures or HMACs to guarantee authenticity.'
          ],
          references: [
            'FIPS PUB 199: Standards for Security Categorization of Federal Information and Information Systems',
            'NIST SP 800-53 Rev. 5: Security and Privacy Controls for Information Systems'
          ]
        },
        {
          title: 'Security Governance, Policies & Risk Terminology',
          duration: '15 min',
          videoTitle: 'Risky Business: Strengthening Cybersecurity with Risk Analysis',
          videoChannel: 'IBM Technology',
          videoUrl: 'https://www.youtube.com/watch?v=_c2L4z-v06g',
          intro: 'Technical defenses fail without coherent governance. Security governance aligns organizational objectives with policies, standards, procedures, and quantitative risk management.',
          objectives: [
            'Differentiate between Assets, Threats, Vulnerabilities, Likelihood, and Risk.',
            'Compare security Policies, Standards, Baselines, Guidelines, and Procedures.',
            'Apply the four risk treatment strategies: Avoid, Mitigate, Transfer, and Accept.'
          ],
          concepts: 'Risk exists at the intersection of an Asset, a Threat capable of exploiting a Vulnerability, and the resulting business Impact. Governance hierarchies start with high-level management Policies, mandate specific technical Standards and Baselines, and provide step-by-step operational Procedures.',
          terminology: [
            ['Vulnerability', 'A weakness in design, implementation, or configuration that can be exploited by a threat source.'],
            ['Threat', 'Any circumstance or actor with the potential to adversely impact organizational operations or assets.'],
            ['Residual Risk', 'The portion of risk remaining after security controls have been applied.'],
            ['Configuration Baseline', 'A minimum set of hardening parameters required across a class of systems (e.g., CIS Benchmarks).']
          ],
          stepsTitle: 'Step-by-Step Risk Assessment Workflow',
          steps: [
            'Catalog critical hardware, software, and data assets along with asset owners.',
            'Identify realistic threat scenarios and known technical or procedural vulnerabilities.',
            'Estimate likelihood and impact to rank risks in a 5x5 risk matrix.',
            'Implement controls to reduce risk below organizational risk appetite and document residual risk.'
          ],
          exampleTitle: 'Practical Lab Activity: Mapping Policy to Technical Standard',
          example: 'Review a high-level policy statement ("All remote administrative access must be strongly authenticated and encrypted"). Translate it into a verifiable technical standard: SSH v2 only, root login disabled, Ed25519 key-based authentication + FIDO2 MFA, and idle session timeout of 10 minutes.',
          scenarioTitle: 'Real-World Scenario: Unpatched Legacy Server Risk Acceptance',
          scenario: 'An enterprise manufacturing plant relies on a legacy controller that cannot be patched without halting production. Instead of leaving it exposed on the corporate LAN, security engineers mitigate the risk using an isolated VLAN and strict firewall allowlists, then formally document executive risk acceptance.',
          takeaways: [
            'Vulnerability without an active threat or exposure yields lower immediate likelihood, but defense requires proactive remediation.',
            'Policies state "what" and "why"; Standards and Procedures specify "how".',
            'Risk can never be reduced to zero; residual risk must always be formally tracked and approved.'
          ],
          references: [
            'NIST SP 800-30 Rev. 1: Guide for Conducting Risk Assessments',
            'CIS Critical Security Controls v8'
          ]
        }
      ]
    },
    {
      number: 2,
      title: 'Threat Landscape & Attack Frameworks',
      lessons: [
        {
          title: 'Threat Actors, Motivations & Attack Vectors',
          duration: '15 min',
          videoTitle: 'Cybersecurity: Crash Course Computer Science #31',
          videoChannel: 'CrashCourse',
          videoUrl: 'https://www.youtube.com/watch?v=bPVaOlJ6ln0',
          intro: 'Defending an organization requires understanding who attacks systems, why they do so, and which entry points (attack vectors) they target.',
          objectives: [
            'Profile Advanced Persistent Threats (APTs), cybercriminal syndicates, hacktivists, and insider threats.',
            'Analyze initial access vectors including spear-phishing, credential stuffing, and supply-chain compromise.',
            'Implement defensive controls tailored to specific threat actor behaviors.'
          ],
          concepts: 'Threat actors differ in resources, stealth, and objectives. Nation-state APTs prioritize long-term espionage and critical infrastructure disruption; financially motivated ransomware groups seek rapid extortion; insider threats (malicious or negligent) already possess authorized access.',
          terminology: [
            ['Advanced Persistent Threat (APT)', 'A well-resourced adversary conducting prolonged, targeted intrusion campaigns.'],
            ['Attack Surface', 'The sum of all exposed points where an unauthorized user can attempt to enter or extract data.'],
            ['Supply-Chain Attack', 'Compromising a trusted third-party vendor or software dependency to infiltrate downstream targets.'],
            ['Credential Stuffing', 'Automated injection of breached username/password pairs across multiple websites.']
          ],
          stepsTitle: 'Attack Surface Reduction Procedure',
          steps: [
            'Enumerate all externally reachable services, APIs, cloud buckets, and remote access portals.',
            'Decommission unused services and restrict administrative interfaces from public internet exposure.',
            'Enforce phishing-resistant MFA and breach-password checks across all identity providers.',
            'Monitor third-party software dependencies with Software Bill of Materials (SBOM) scanning.'
          ],
          exampleTitle: 'Practical Example: Analyzing Phishing Email Headers',
          example: 'Inspect a raw email header in a safe text viewer. Verify `Authentication-Results` for `spf=pass`, `dkim=pass`, and `dmarc=pass`, and compare the `From` display address against the `Return-Path` and `Received` hop chain to spot domain spoofing.',
          scenarioTitle: 'Real-World Scenario: SolarWinds Supply-Chain Intrusion',
          scenario: 'In the 2020 SolarWinds incident, threat actors compromised the build pipeline of the Orion network monitoring software, digitally signing trojanized updates distributed to thousands of organizations.',
          takeaways: [
            'Human factors and stolen credentials remain the most common initial access vectors.',
            'Insider threats require continuous least-privilege enforcement and behavioral monitoring.',
            'Supply-chain security requires verifying software integrity and build provenance.'
          ],
          references: [
            'ENISA Threat Landscape Annual Report',
            'Verizon Data Breach Investigations Report (DBIR)'
          ]
        },
        {
          title: 'Cyber Kill Chain & MITRE ATT&CK Framework',
          duration: '20 min',
          videoTitle: 'MITRE ATT&CK® Framework',
          videoChannel: 'mitrecorp (The MITRE Corporation)',
          videoUrl: 'https://www.youtube.com/watch?v=Yxv1suJYMI8',
          intro: 'Structured adversary models such as the Lockheed Martin Cyber Kill Chain and the MITRE ATT&CK knowledge base allow defenders to map adversary Tactics, Techniques, and Procedures (TTPs) and build detection coverage.',
          objectives: [
            'Trace the seven phases of the Lockheed Martin Cyber Kill Chain.',
            'Navigate MITRE ATT&CK Tactics (the "why") and Techniques/Sub-techniques (the "how").',
            'Apply the Pyramid of Pain to prioritize behavioral detections over atomic indicators.'
          ],
          concepts: 'The Cyber Kill Chain models linear intrusion stages: Reconnaissance, Weaponization, Delivery, Exploitation, Installation, Command & Control (C2), and Actions on Objectives. MITRE ATT&CK expands this into a granular matrix of 14 Enterprise Tactics (from Initial Access to Impact) and hundreds of specific techniques.',
          terminology: [
            ['TTPs', 'Tactics (adversary goals), Techniques (methods used to achieve goals), and Procedures (specific implementation details).'],
            ['Indicator of Compromise (IoC)', 'Forensic artifacts such as file hashes, IP addresses, or domains indicating a past intrusion.'],
            ['Pyramid of Pain', 'David Bianco model showing that detecting TTPs imposes far greater cost on attackers than blocking hashes or IPs.'],
            ['Living off the Land (LotL)', 'Abusing legitimate built-in OS binaries (e.g., PowerShell, certutil) to blend in with normal admin activity.']
          ],
          stepsTitle: 'Mapping an Incident to MITRE ATT&CK',
          steps: [
            'Collect telemetry from endpoint process creation, authentication logs, and network flows.',
            'Identify the adversary tactical objective at each stage (e.g., Persistence, Privilege Escalation, Lateral Movement).',
            'Match observed commands and artifacts to ATT&CK Technique IDs (e.g., T1059.001 PowerShell, T1078 Valid Accounts).',
            'Design SIEM detection rules and preventive mitigations mapped to those Technique IDs.'
          ],
          exampleTitle: 'Practical Lab Activity: Mapping Logs to ATT&CK Techniques',
          example: 'Given an audit log showing repeated failed logins followed by a successful login (`T1110 Brute Force` -> `T1078 Valid Accounts`) and creation of a scheduled task (`T1053.005 Scheduled Task`), document the defensive control that breaks each link in the chain.',
          scenarioTitle: 'Real-World Scenario: Stopping Ransomware Before Encryption',
          scenario: 'Modern ransomware gangs spend days conducting credential dumping, internal reconnaissance, and lateral movement before deploying encryption payloads. SOC teams that alert on TTPs during Lateral Movement isolate affected hosts before data encryption occurs.',
          takeaways: [
            'Breaking any single stage of the Cyber Kill Chain disrupts the adversary objective.',
            'Hashes and IP addresses are trivial for attackers to rotate; behavioral TTP detections are durable.',
            'MITRE ATT&CK provides a common language connecting red teams, SOC analysts, and threat intelligence.'
          ],
          references: [
            'MITRE ATT&CK Enterprise Matrix: https://attack.mitre.org',
            'Lockheed Martin: Intelligence-Driven Computer Network Defense'
          ]
        }
      ]
    },
    {
      number: 3,
      title: 'Defense-in-Depth & Security Controls',
      lessons: [
        {
          title: 'Administrative, Technical & Physical Security Controls',
          duration: '15 min',
          videoTitle: 'Security Controls - CompTIA Security+ SY0-701 - 1.1',
          videoChannel: 'Professor Messer',
          videoUrl: 'https://www.youtube.com/watch?v=STM3EUvL7wg',
          intro: 'No single security product is infallible. Defense-in-Depth layers multiple independent controls across Administrative, Technical, and Physical categories and across Preventive, Detective, Corrective, and Deterrent functions.',
          objectives: [
            'Categorize controls by class (Administrative, Technical/Logical, Physical) and function (Preventive, Detective, Corrective, Compensating).',
            'Explain why single-point security controls fail under real-world conditions.',
            'Design compensating controls when primary technical controls cannot be deployed.'
          ],
          concepts: 'Preventive controls stop unauthorized actions before they occur (e.g., firewalls, MFA, security awareness training). Detective controls discover and alert on active or past events (e.g., IDS, SIEM, audit log reviews). Corrective controls restore normal operations and remediate damage (e.g., immutable backups, incident response playbooks, patch deployment).',
          terminology: [
            ['Defense-in-Depth', 'Layering independent security mechanisms so that if one layer fails, subsequent layers contain the threat.'],
            ['Compensating Control', 'An alternative control implemented when a primary requirement is technically or operationally infeasible.'],
            ['Principle of Least Privilege', 'Granting users and processes only the minimum permissions necessary to perform their authorized tasks.'],
            ['Separation of Duties', 'Dividing critical workflows among multiple individuals to prevent unilateral fraud or abuse.']
          ],
          stepsTitle: 'Building a Layered Control Matrix',
          steps: [
            'Define the protected asset and primary threat scenarios.',
            'Establish Administrative controls (acceptable use policy, background checks, change management).',
            'Deploy Technical controls across network, host, application, and data layers.',
            'Verify Physical controls (badge access, server room CCTV, environmental sensors) and test recovery procedures.'
          ],
          exampleTitle: 'Practical Example: Database Protection Across Four Layers',
          example: 'Protect a student records database using: (1) Perimeter/Network: private subnet with no public IP; (2) Host: OS hardening and host firewall; (3) Application: parameterized queries and RBAC; (4) Data: AES-256 encryption at rest and daily offline backups.',
          scenarioTitle: 'Real-World Scenario: Phished Credentials Contained by Layered Controls',
          scenario: 'An employee enters their corporate password on a phishing site. Because the organization enforces hardware-token MFA (Preventive), segments internal VLANs (Technical), and alerts on impossible-travel login attempts (Detective), the attacker is blocked from accessing internal servers.',
          takeaways: [
            'Effective security combines Preventive, Detective, and Corrective controls.',
            'Physical security is essential because physical access often bypasses logical OS protections.',
            'Least Privilege and Separation of Duties limit the blast radius of any compromised account.'
          ],
          references: [
            'NIST SP 800-53 Rev. 5 Control Families',
            'PCI DSS v4.0 Compensating Controls Appendix'
          ]
        },
        {
          title: 'Zero Trust Architecture & Endpoint Hardening',
          duration: '15 min',
          videoTitle: 'Zero Trust Explained in 4 mins',
          videoChannel: 'IBM Technology',
          videoUrl: 'https://www.youtube.com/watch?v=yn6CPQ9RioA',
          intro: 'Traditional castle-and-moat networks assumed everything inside the corporate LAN was trustworthy. Zero Trust Architecture (NIST SP 800-207) eliminates implicit trust based on network location and continuously verifies every request.',
          objectives: [
            'Explain the core tenets of Zero Trust Architecture (NIST SP 800-207).',
            'Distinguish between the Policy Engine, Policy Administrator, and Policy Enforcement Point.',
            'Apply OS hardening baselines to workstations and servers.'
          ],
          concepts: 'Zero Trust operates on "Never trust, always verify." Every access request is evaluated dynamically based on user identity, device health posture, geolocation, and resource sensitivity. Endpoint hardening complements Zero Trust by disabling unnecessary services, enforcing full-disk encryption (BitLocker/LUKS), and running Endpoint Detection and Response (EDR).',
          terminology: [
            ['Zero Trust Architecture (ZTA)', 'A security model that requires strict identity and device verification for every person and service trying to access resources.'],
            ['Policy Enforcement Point (PEP)', 'The gateway component that enables, monitors, and terminates connections between a subject and an enterprise resource.'],
            ['Micro-segmentation', 'Dividing network and cloud workloads into granular zones with individual access policies.'],
            ['EDR', 'Endpoint Detection and Response — continuous host telemetry monitoring and automated containment.']
          ],
          stepsTitle: 'Workstation & Server Hardening Checklist',
          steps: [
            'Remove unneeded packages, sample applications, and legacy protocols (SMBv1, Telnet, SSLv3).',
            'Enable Full-Disk Encryption (FDE) backed by a Trusted Platform Module (TPM 2.0).',
            'Configure automatic security updates and application allowlisting.',
            'Forward host security logs (Sysmon / auditd) to a centralized SIEM.'
          ],
          exampleTitle: 'Practical Lab Activity: Auditing Local Listening Ports & Services',
          example: 'Run `ss -tulnp` on Linux or `Get-NetTCPConnection -State Listen` in Windows PowerShell to list all processes listening for network connections. Identify any unnecessary services bound to `0.0.0.0` and document how to restrict them to `127.0.0.1` or disable them.',
          scenarioTitle: 'Real-World Scenario: Preventing Lateral Movement After Laptop Compromise',
          scenario: 'A contractor connects an infected laptop to the campus Wi-Fi. Under Zero Trust, the campus Wi-Fi provides no implicit access to internal servers; device posture checks fail due to tampered EDR status, and the Policy Enforcement Point quarantines the session immediately.',
          takeaways: [
            'Network location alone must never grant trust or access privileges.',
            'Zero Trust pairs strong identity verification with continuous device posture assessment.',
            'Hardening reduces the local attack surface by removing unnecessary software and services.'
          ],
          references: [
            'NIST SP 800-207: Zero Trust Architecture',
            'DISA STIGs and CIS Benchmarks'
          ]
        }
      ]
    },
    {
      number: 4,
      title: 'Applied Cryptography Essentials',
      lessons: [
        {
          title: 'Symmetric & Asymmetric Encryption in Practice',
          duration: '20 min',
          videoTitle: 'Asymmetric Encryption - Simply explained',
          videoChannel: 'Simply Explained',
          videoUrl: 'https://www.youtube.com/watch?v=AQDCe585Lnc',
          intro: 'Modern cybersecurity relies on mathematically proven cryptographic algorithms to protect data in transit and at rest. Understanding how symmetric and asymmetric systems complement each other is essential for every security engineer.',
          objectives: [
            'Compare symmetric encryption (AES-GCM, ChaCha20-Poly1305) with asymmetric cryptography (RSA, ECDHE, Ed25519).',
            'Explain why hybrid encryption is used in TLS and secure messaging.',
            'Identify dangerous cryptographic pitfalls such as ECB mode, static IVs, and weak key sizes.'
          ],
          concepts: 'Symmetric encryption uses a single shared secret key for fast bulk data encryption (e.g., AES-256-GCM provides both confidentiality and authenticated integrity). Asymmetric (public-key) cryptography uses a mathematically linked key pair (public and private keys) to solve key exchange (ECDHE) and digital signatures (Ed25519/RSA-PSS).',
          terminology: [
            ['AEAD', 'Authenticated Encryption with Associated Data (e.g., AES-GCM) — simultaneously guarantees confidentiality and integrity.'],
            ['Initialization Vector (IV) / Nonce', 'A unique value used once per encryption operation to ensure identical plaintexts produce distinct ciphertexts.'],
            ['Perfect Forward Secrecy (PFS)', 'Key agreement property ensuring that compromise of a long-term private key does not expose past session keys.'],
            ['Key Derivation Function (KDF)', 'Algorithms (HKDF, PBKDF2, Argon2) that derive cryptographically strong keys from secrets or passwords.']
          ],
          stepsTitle: 'How Hybrid Encryption Works in a TLS Session',
          steps: [
            'Client and server perform an Ephemeral Elliptic Curve Diffie-Hellman (ECDHE) key exchange.',
            'Server authenticates its identity by signing the handshake parameters with its X.509 private key.',
            'Both parties derive shared ephemeral symmetric session keys using HKDF.',
            'All application traffic is encrypted at high speed using AES-GCM or ChaCha20-Poly1305.'
          ],
          exampleTitle: 'Practical Lab Activity: Encrypting a File with OpenSSL AES-256',
          example: 'Using OpenSSL in a terminal, encrypt a test document with `openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt -in notes.txt -out notes.enc` and decrypt it with `openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -in notes.enc -out notes_dec.txt`. Compare the binary ciphertext with the plaintext.',
          scenarioTitle: 'Real-World Scenario: The Danger of Electronic Codebook (ECB) Mode',
          scenario: 'When an application encrypts structured data or bitmap images using AES in ECB mode, identical 16-byte plaintext blocks produce identical ciphertext blocks, leaking visual patterns and repeating fields without needing the key.',
          takeaways: [
            'Never design custom cryptographic algorithms; always use vetted libraries and AEAD modes like AES-256-GCM.',
            'Symmetric encryption provides speed for bulk data; asymmetric cryptography enables key exchange and digital signatures.',
            'Ephemeral key exchange (ECDHE) provides Forward Secrecy against retrospective decryption.'
          ],
          references: [
            'NIST SP 800-57: Recommendation for Key Management',
            'FIPS 197: Advanced Encryption Standard (AES)'
          ]
        },
        {
          title: 'Hashing, Digital Signatures & Public Key Infrastructure (PKI)',
          duration: '20 min',
          videoTitle: 'Tech Talk: What is Public Key Infrastructure (PKI)?',
          videoChannel: 'IBM Technology',
          videoUrl: 'https://www.youtube.com/watch?v=0ctat6RBrFo',
          intro: 'How does your browser know that `university.edu` truly belongs to your university and not a man-in-the-middle attacker? Cryptographic hashes, digital signatures, and Public Key Infrastructure (PKI) establish verifiable trust across untrusted networks.',
          objectives: [
            'Explain pre-image resistance, second pre-image resistance, and collision resistance in cryptographic hash functions.',
            'Trace how digital signatures provide message integrity, sender authentication, and non-repudiation.',
            'Inspect X.509 digital certificates, Certificate Authorities (CAs), and certificate revocation mechanisms.'
          ],
          concepts: 'Cryptographic hash functions (SHA-256, SHA-3) map arbitrary inputs to fixed-size digests and are one-way. For password storage, specialized slow, salted memory-hard hashes (Argon2id, bcrypt) defend against GPU cracking. In PKI, a trusted Certificate Authority (CA) digitally signs an X.509 certificate binding a domain name to a public key.',
          terminology: [
            ['Collision Resistance', 'Infeasibility of finding two different inputs that produce the exact same cryptographic hash output.'],
            ['Salt', 'A unique random value appended to each password before hashing to defeat precomputed rainbow tables.'],
            ['X.509 Certificate', 'A standardized digital document that binds an identity (Subject/SAN) to a public key, signed by a CA.'],
            ['HMAC', 'Hash-based Message Authentication Code — combines a cryptographic hash with a secret key to verify integrity and authenticity.']
          ],
          stepsTitle: 'Verifying an X.509 Certificate Chain of Trust',
          steps: [
            'Retrieve the leaf server certificate, intermediate CA certificate(s), and root CA anchor.',
            'Check the validity period (`Not Before` and `Not After`) and verify the Subject Alternative Name (SAN) matches the hostname.',
            'Verify each certificate digital signature using the public key of its issuing parent CA up to a trusted Root CA.',
            'Check revocation status via OCSP Stapling or CRLite.'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting a Website TLS Certificate',
          example: 'Run `openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null | openssl x509 -text -noout` (or inspect the padlock in browser DevTools Security tab) to view the Subject Alternative Names, Signature Algorithm, Public Key size, and Issuer hierarchy.',
          scenarioTitle: 'Real-World Scenario: Compromised Certificate Authority (DigiNotar)',
          scenario: 'When the DigiNotar CA was breached in 2011, attackers issued fraudulent wildcard certificates for major domains. This incident led to Certificate Transparency (CT) logs, which publicly record every certificate issued by trusted CAs.',
          takeaways: [
            'General-purpose fast hashes (SHA-256) are for file/message integrity; password storage requires salted bcrypt, scrypt, or Argon2id.',
            'A digital signature is created with the sender private key and verified with the sender public key.',
            'Certificate Transparency logs and short-lived automated certificates (ACME) strengthen modern PKI.'
          ],
          references: [
            'RFC 5280: Internet X.509 Public Key Infrastructure Certificate and CRL Profile',
            'OWASP Password Storage Cheat Sheet'
          ]
        }
      ]
    },
    {
      number: 5,
      title: 'Identity & Access Management (IAM)',
      lessons: [
        {
          title: 'Authentication Factors, MFA & Password Security',
          duration: '15 min',
          videoTitle: 'OAuth 2.0 and OpenID Connect (in plain English)',
          videoChannel: 'OktaDev',
          videoUrl: 'https://www.youtube.com/watch?v=996OiexHze0',
          intro: 'Identity is the primary security perimeter in cloud and enterprise environments. Strong authentication verifies who a user or service is before any access decision is made.',
          objectives: [
            'Distinguish between Identification, Authentication (AuthN), Authorization (AuthZ), and Accounting (AAA).',
            'Evaluate knowledge, possession, and inherence authentication factors.',
            'Compare SMS OTP, TOTP authenticator apps, push MFA, and phishing-resistant FIDO2/WebAuthn passkeys.'
          ],
          concepts: 'Multi-Factor Authentication (MFA) requires two or more independent factors: Something You Know (password/PIN), Something You Have (hardware security key, authenticator token), and Something You Are (biometrics). Not all MFA is equal: SMS codes are vulnerable to SIM swapping and real-time reverse-proxy phishing, whereas FIDO2/WebAuthn binds cryptographic challenge-response signatures to the exact origin domain.',
          terminology: [
            ['FIDO2 / WebAuthn', 'W3C/FIDO standard for phishing-resistant public-key authentication using passkeys or hardware security keys.'],
            ['TOTP', 'Time-based One-Time Password (RFC 6238) generated from a shared secret and the current 30-second timestamp.'],
            ['MFA Fatigue (Push Bombing)', 'Flooding a user with MFA push notifications until they accidentally approve one.'],
            ['NIST SP 800-63B', 'Digital Identity Guidelines specifying modern password rules (length over arbitrary complexity, no forced periodic resets without compromise, breached-password screening).']
          ],
          stepsTitle: 'Implementing NIST SP 800-63B Compliant Authentication',
          steps: [
            'Require a minimum password length of 8–12+ characters and allow passphrases up to 64+ characters.',
            'Screen new passwords against lists of known breached credentials.',
            'Enforce rate limiting and account lockouts/backoff against online brute-force attempts.',
            'Require phishing-resistant MFA (WebAuthn/FIDO2) or number-matching TOTP for all accounts.'
          ],
          exampleTitle: 'Practical Example: Why Origin-Bound WebAuthn Stops Evilginx Phishing',
          example: 'When a user visits a lookalike phishing domain `un1versity-login.com`, a FIDO2 security key includes the browser origin (`https://un1versity-login.com`) inside the signed cryptographic assertion. The legitimate server `university.edu` immediately rejects the signature because the origin does not match.',
          scenarioTitle: 'Real-World Scenario: Uber 2022 MFA Fatigue Social Engineering',
          scenario: 'In 2022, an attacker purchased a contractor leaked credentials and repeatedly triggered MFA push notifications for over an hour while posing as IT support on messaging apps. Switching to number-matching or FIDO2 hardware keys eliminates push-bombing risk.',
          takeaways: [
            'Two passwords or a password plus a security question is still single-factor authentication (two knowledge factors).',
            'NIST SP 800-63B prioritizes password length and breach screening over arbitrary symbol/rotation rules.',
            'FIDO2/WebAuthn passkeys provide cryptographic protection against real-time adversary-in-the-middle phishing.'
          ],
          references: [
            'NIST SP 800-63B: Digital Identity Guidelines — Authentication and Lifecycle Management',
            'FIDO Alliance Specifications (fidoalliance.org)'
          ]
        },
        {
          title: 'Access Control Models: DAC, MAC, RBAC & ABAC',
          duration: '15 min',
          videoTitle: 'Access Controls - CompTIA Security+ SY0-701 - 4.6',
          videoChannel: 'Professor Messer',
          videoUrl: 'https://www.youtube.com/watch?v=9ANHcZwJfdQ',
          intro: 'Once a user is authenticated, Authorization determines which resources they can read, modify, or execute. Formal access control models ensure permissions scale securely across thousands of users and microservices.',
          objectives: [
            'Compare Discretionary (DAC), Mandatory (MAC), Role-Based (RBAC), and Attribute-Based (ABAC) access control models.',
            'Prevent privilege creep through periodic access reviews and Just-In-Time (JIT) elevation.',
            'Understand OAuth 2.0, OpenID Connect (OIDC), and JSON Web Tokens (JWT) in modern web authorization.'
          ],
          concepts: 'DAC allows resource owners to grant access at their discretion (e.g., standard UNIX/NTFS file permissions). MAC enforces system-wide security labels and clearances (e.g., SELinux, military Top Secret classifications). RBAC assigns permissions to job roles rather than individuals. ABAC evaluates fine-grained attributes of the subject, resource, action, and environment (time of day, device posture).',
          terminology: [
            ['RBAC', 'Role-Based Access Control — permissions are grouped into roles (e.g., Student, Instructor, Admin) assigned to users.'],
            ['ABAC', 'Attribute-Based Access Control — dynamic policy evaluation using user, resource, and environmental attributes.'],
            ['Privilege Creep', 'Gradual accumulation of unnecessary permissions as employees change roles over time without revoking old rights.'],
            ['Principle of Least Privilege', 'Ensuring every user, service account, and token holds only the minimum scopes required.']
          ],
          stepsTitle: 'Designing an Enterprise RBAC & ABAC Policy',
          steps: [
            'Define distinct business roles and list the exact API endpoints and database actions each role requires.',
            'Eliminate direct user-to-permission assignments in favor of role memberships.',
            'Add contextual ABAC rules for high-risk actions (e.g., admin actions require corporate IP + hardware MFA).',
            'Schedule quarterly access certification reviews to revoke dormant or excessive privileges.'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting RBAC Claims in a JWT',
          example: 'Examine how AccessEase enforces authorization in `server/index.js`: the JWT payload contains `{ id, role }`, and the `admin` middleware checks `req.user.role === "admin"` on the server side after verifying the cryptographic signature and current database status.',
          scenarioTitle: 'Real-World Scenario: Over-Privileged Cloud Service Account',
          scenario: 'A web application uses a cloud IAM role with `*:*` (full administrator) permissions instead of read-only access to a single S3 bucket. When an attacker exploits a vulnerability in the web app, they use the over-privileged service account to compromise the entire cloud tenant.',
          takeaways: [
            'Client-side UI hiding is never authorization; every API endpoint must verify permissions on the server.',
            'RBAC simplifies administration; ABAC adds context-aware precision.',
            'Service accounts and API tokens require the same least-privilege rigor as human users.'
          ],
          references: [
            'NIST SP 800-162: Guide to Attribute Based Access Control (ABAC)',
            'ANSI INCITS 359: Role-Based Access Control Standard'
          ]
        }
      ]
    },
    {
      number: 6,
      title: 'Security Frameworks, Compliance & Ethics',
      lessons: [
        {
          title: 'NIST Cybersecurity Framework (CSF 2.0) & ISO/IEC 27001',
          duration: '15 min',
          videoTitle: 'Building a Cybersecurity Framework',
          videoChannel: 'IBM Technology',
          videoUrl: 'https://www.youtube.com/watch?v=Ula3TG8QS7g',
          intro: 'Industry frameworks translate abstract security goals into repeatable, auditable engineering programs. NIST CSF 2.0 and ISO/IEC 27001 are the two most widely adopted global standards.',
          objectives: [
            'Explain the six core functions of NIST CSF 2.0: Govern, Identify, Protect, Detect, Respond, and Recover.',
            'Understand how an Information Security Management System (ISMS) operates under ISO/IEC 27001.',
            'Align regulatory requirements (GDPR, HIPAA, PCI DSS) with unified technical controls.'
          ],
          concepts: 'NIST CSF 2.0 places "Govern" at the center of five operational functions: Identify (asset/risk discovery), Protect (safeguards), Detect (anomaly/event monitoring), Respond (incident containment), and Recover (resilience and restoration). ISO/IEC 27001 establishes a formal Information Security Management System (ISMS) driven by continuous improvement and Annex A controls.',
          terminology: [
            ['NIST CSF 2.0', 'Voluntary framework of standards, guidelines, and best practices to manage cybersecurity risk across six core functions.'],
            ['ISMS', 'Information Security Management System — systematic approach to managing sensitive company information under ISO/IEC 27001.'],
            ['Statement of Applicability (SoA)', 'Document in ISO 27001 justifying which Annex A controls are implemented or excluded.'],
            ['Compliance vs Security', 'Compliance satisfies a baseline audit snapshot; security is the continuous practice of defending against evolving threats.']
          ],
          stepsTitle: 'Conducting a NIST CSF 2.0 Maturity Gap Analysis',
          steps: [
            'Determine the Current Profile of the organization across Govern, Identify, Protect, Detect, Respond, and Recover.',
            'Define the Target Profile aligned with business criticality and regulatory obligations.',
            'Analyze gaps between the Current and Target profiles (e.g., strong Protect controls but weak Detect/Recover capabilities).',
            'Build a prioritized, funded roadmap to close high-risk gaps.'
          ],
          exampleTitle: 'Practical Example: Balancing Investment Across CSF Functions',
          example: 'Map a campus LMS across NIST CSF 2.0: Govern (privacy policy), Identify (asset inventory), Protect (TLS + bcrypt + RBAC), Detect (rate-limit alerts & audit logs), Respond (account lockout & token revocation), Recover (automated SQLite backups).',
          scenarioTitle: 'Real-World Scenario: Passed Compliance Audit, Failed Incident Detection',
          scenario: 'A retailer passes an annual compliance check on paper, but disables SIEM alerts later in the year to reduce noise. Attackers dwell in the network for months undetected—proving that point-in-time compliance must be backed by continuous operational monitoring.',
          takeaways: [
            'NIST CSF 2.0 added the "Govern" function to emphasize executive accountability and supply-chain risk.',
            'Balanced security requires investment in Detect, Respond, and Recover—not only Protect.',
            'Frameworks let security teams communicate technical risk clearly to organizational leadership.'
          ],
          references: [
            'NIST Cybersecurity Framework (CSF) 2.0 (2024)',
            'ISO/IEC 27001:2022 Information Security, Cybersecurity and Privacy Protection'
          ]
        },
        {
          title: 'Cybersecurity Ethics, Legal Boundaries & Responsible Disclosure',
          duration: '15 min',
          videoTitle: 'What Is Ethical Hacking? Roles, Skills, and Cybersecurity',
          videoChannel: 'IBM Technology',
          videoUrl: 'https://www.youtube.com/watch?v=WYkbKzDfgqo',
          intro: 'Cybersecurity professionals wield powerful analytical techniques. Operating strictly within legal authorization, ethical codes, and coordinated vulnerability disclosure (CVD) separates professional security defenders from malicious actors.',
          objectives: [
            'Understand legal authorization boundaries, Rules of Engagement (RoE), and computer crime laws.',
            'Follow Coordinated Vulnerability Disclosure (CVD) and ISO/IEC 29147 standards when reporting flaws.',
            'Apply professional codes of ethics from (ISC)², ACM, and IEEE.'
          ],
          concepts: 'Testing any system without explicit written permission from the system owner is illegal and unethical. Authorized penetration testing and bug bounty programs define strict scope, Rules of Engagement (RoE), prohibited actions (such as Denial of Service or accessing other users data), and safe harbor provisions.',
          terminology: [
            ['Rules of Engagement (RoE)', 'Formal legal document defining authorized target scope, testing windows, permitted techniques, and emergency contacts.'],
            ['Coordinated Vulnerability Disclosure (CVD)', 'Process of privately reporting a security flaw to a vendor so a patch can be released before public disclosure.'],
            ['CVE', 'Common Vulnerabilities and Exposures — standardized identifier for publicly known software vulnerabilities.'],
            ['Safe Harbor', 'Policy clause promising not to pursue legal action against researchers who follow disclosure rules in good faith.']
          ],
          stepsTitle: 'How to Write a Professional Vulnerability Disclosure Report',
          steps: [
            'Verify the target is in scope of an authorized program or check the domain `/.well-known/security.txt` file (RFC 9116).',
            'Stop testing immediately upon confirming a vulnerability—never exfiltrate personal data or pivot further.',
            'Document a clear description, affected component/version, minimal safe proof-of-concept, CVSS severity rationale, and remediation advice.',
            'Transmit the report privately over the vendor encrypted channel and respect the agreed remediation timeline.'
          ],
          exampleTitle: 'Practical Lab Activity: Inspecting RFC 9116 security.txt',
          example: 'Many major organizations publish `https://<domain>/.well-known/security.txt` specifying their security contact, PGP key, and disclosure policy. Draft a sample `security.txt` file for a university web portal including `Contact`, `Expires`, `Preferred-Languages`, and `Policy` fields.',
          scenarioTitle: 'Real-World Scenario: Scope Creep During an Authorized Assessment',
          scenario: 'During a web application test for a client, a consultant discovers credentials pointing to a third-party cloud provider not owned by the client. The consultant immediately halts testing on that external asset and notifies the client point of contact rather than accessing the unauthorized system.',
          takeaways: [
            'Explicit written authorization and strict adherence to scope are non-negotiable prerequisites for any security testing.',
            'RFC 9116 (`security.txt`) standardizes how organizations publish vulnerability reporting channels.',
            'Ethical security practice protects users, respects privacy, and strengthens the broader digital ecosystem.'
          ],
          references: [
            'RFC 9116: A File Format to Aid in Security Vulnerability Disclosure (security.txt)',
            'ISO/IEC 29147: Information Technology — Security Techniques — Vulnerability Disclosure'
          ]
        }
      ]
    }
  ]
}
