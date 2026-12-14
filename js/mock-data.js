// Seeded demo data. No real student data ever enters this repo.
const now = Date.now();
const ago = h => new Date(now - h * 3600000).toISOString();

export function seed() {
  return {
    session: { role: 'owner', aal: 'aal2', email: 'owner@example.com', signedIn: true },
    reports: [
      { id: 'R1001', qid: 'Q1000068628', kind: 'wrong_key', note: 'All four options are blank; solution points to option 2.', status: 'open', assignee: '', resolution: '', user: 'anon-8f2a', at: ago(2), context: { exam: 'RRB NTPC G', mock: '24 Jun 2025 S1', shown: 2 }, count: 6 },
      { id: 'R1002', qid: 'Q1000011500', kind: 'image', note: 'Options B to D missing after scrape.', status: 'open', assignee: '', resolution: '', user: 'anon-1b7c', at: ago(5), context: { exam: 'SSC CHSL', mock: '18 Nov 2025 S1', shown: 0 }, count: 3 },
      { id: 'R1003', qid: 'Q1000028313', kind: 'wrong_key', note: 'Options A and B are both 10.', status: 'triaged', assignee: 'editor@example.com', resolution: '', user: 'anon-33de', at: ago(20), context: { exam: 'SSC MTS', mock: '06 Feb 2026 S2', shown: 1 }, count: 2 },
      { id: 'R1004', qid: 'Q1000079997', kind: 'typo', note: 'Hindi translation is awkward.', status: 'open', assignee: '', resolution: '', user: 'anon-90aa', at: ago(26), context: { exam: 'RRB ALP', mock: '03 Nov 2026 S1', shown: 2 }, count: 1 },
      { id: 'R1005', qid: 'Q1000038134', kind: 'other', note: 'Explanation references a different question.', status: 'closed', assignee: 'moderator@example.com', resolution: 'Waived — working as intended', user: 'anon-12cd', at: ago(46), context: { exam: 'RRB NTPC', mock: '18 Mar 2026 S3', shown: 2 }, count: 1 },
    ],
    questions: [
      {
        qid: 'Q1000068628', exam: 'RRB NTPC G', mock: '24 Jun 2025 S1', topic: 'General Awareness',
        q: 'Which icon represents the Save action?', qh: 'सेव एक्शन कौन-सा आइकॉन दर्शाता है?',
        o: ['', '', '', ''], oh: ['', '', '', ''], a: 1,
        s: '<p>The floppy-disk icon represents <b>Save</b>.</p>', sh: '<p>फ्लॉपी डिस्क आइकॉन <b>सेव</b> दर्शाता है।</p>',
        tp: 'Computer', sb: 'RRB NTPC G', sc: 'PYQ 2025', baseHash: 'base-hash-1', hidden: false,
      },
      {
        qid: 'Q1000011500', exam: 'SSC CHSL', mock: '18 Nov 2025 S1', topic: 'English',
        q: 'Who was the first person to reach the place?', qh: 'वहाँ पहुँचने वाला पहला व्यक्ति कौन था?',
        o: ['Ravi', '', '', ''], oh: ['रवि', '', '', ''], a: 0,
        s: '<p>The passage names <b>Ravi</b>.</p>', sh: '<p>अनुच्छेद में <b>रवि</b> का नाम है।</p>',
        tp: 'Comprehension', sb: 'SSC CHSL', sc: 'PYQ 2025', baseHash: 'h-11500', hidden: false,
      },
      {
        qid: 'Q1000028313', exam: 'SSC MTS', mock: '06 Feb 2026 S2', topic: 'Math',
        q: 'What is 10 × 100?', qh: '10 × 100 क्या है?',
        o: ['10', '10', '100', '1000'], oh: ['10', '10', '100', '1000'], a: 3,
        s: '<p>10 × 100 = <b>1000</b>.</p>', sh: '<p>10 × 100 = <b>1000</b>।</p>',
        tp: 'Multiplication', sb: 'SSC MTS', sc: 'PYQ 2026', baseHash: 'h-28313', hidden: false,
      },
      {
        qid: 'Q1000079997', exam: 'RRB ALP', mock: '03 Nov 2026 S1', topic: 'Physics',
        q: 'In uniform circular motion, the acceleration is:', qh: 'एकसमान वृत्तीय गति में त्वरण होता है:',
        o: ['Along the radius outward', 'Tangential to the path', 'Along the radius inward', 'Zero'],
        oh: ['त्रिज्या के अनुदिश बाहर', 'पथ के स्पर्शरेखीय', 'त्रिज्या के अनुदिश अंदर', 'शून्य'], a: 2,
        s: '<p>The acceleration is <b>centripetal</b>, i.e. along the radius inward.</p>', sh: '<p>त्वरण <b>अभिकेंद्री</b> है।</p>',
        tp: 'Mechanics', sb: 'RRB ALP', sc: 'PYQ 2026', baseHash: 'h-79997', hidden: false,
      },
      {
        qid: 'Q1000038134', exam: 'RRB NTPC G', mock: '18 Mar 2026 S3', topic: 'Computer',
        q: 'Which of the following demonstrates the use of computers in scientific research?',
        qh: 'कौन-सा विकल्प वैज्ञानिक अनुसंधान में कंप्यूटर के उपयोग को दर्शाता है?',
        o: ['Online shopping', 'Ticket reservation', 'Simulation of experiments', 'Word processing'],
        oh: ['ऑनलाइन खरीदारी', 'टिकट आरक्षण', 'प्रयोगों का सिमुलेशन', 'वर्ड प्रोसेसिंग'], a: 2,
        s: '<p><b>Simulation of experiments</b> is a scientific use.</p>', sh: '<p><b>प्रयोगों का सिमुलेशन</b> वैज्ञानिक उपयोग है।</p>',
        tp: 'Computer Basics', sb: 'RRB NTPC G', sc: 'PYQ 2026', baseHash: 'h-38134', hidden: false,
      },
    ],
    overrides: [
      { id: 'O2001', qid: 'Q1000079997', patch: { s: '<p>Corrected explanation.</p>' }, reason: 'Broken HTML in solution', status: 'published', baseHash: 'h-79997', author: 'editor@example.com', reviewer: 'owner@example.com', version: 1, at: ago(72) },
      { id: 'O2002', qid: 'Q1000011500', patch: { o: ['Ravi', 'Vijay', 'Suresh', 'Anil'] }, reason: 'Restore scraped options', status: 'review', baseHash: 'h-11500', author: 'editor@example.com', reviewer: '', version: 2, at: ago(8) },
    ],
    published: null,
    pipeline: {
      paused: false,
      runs: [
        { id: 'run-551', kind: 'sync', status: 'success', at: ago(3), duration: 94, runUrl: 'https://github.com/purendar950/rrb-mock-practice/actions', summary: { newMocks: 2, newQuestions: 48, conflicts: 1 } },
        { id: 'run-550', kind: 'deploy', status: 'success', at: ago(4), duration: 61, runUrl: 'https://github.com/purendar950/rrb-mock-practice/actions', summary: { files: 1796 } },
        { id: 'run-549', kind: 'validate', status: 'failed', at: ago(28), duration: 22, runUrl: 'https://github.com/purendar950/rrb-mock-practice/actions', summary: { newBroken: 3 } },
      ],
    },
    announcements: [
      { id: 'A3001', title: 'Scheduled maintenance', body: 'Practice will be read-only for 10 minutes tonight.', kind: 'maintenance', audience: 'all', startsAt: ago(1), endsAt: ago(-6), pinned: true, createdBy: 'owner@example.com' },
      { id: 'A3002', title: 'New SSC GK set added', body: '53394 deduplicated PYQs are now live.', kind: 'info', audience: 'all', startsAt: ago(30), endsAt: ago(-100), pinned: false, createdBy: 'editor@example.com' },
    ],
    flags: { maintenance_mode: false, ai_tutor_enabled: true, offline_pack_enabled: true, reattempt_default: false, min_app_version: '1.0.0' },
    users: [
      { id: 'u-1', emailMasked: 'a***@example.com', fullName: 'Anon A', username: 'anona', mobileMasked: '98******10', signupAt: ago(200), lastSeen: ago(1), attempts: 142, suspended: false },
      { id: 'u-2', emailMasked: 'r***@example.com', fullName: 'Ravi K', username: 'ravik', mobileMasked: '99******22', signupAt: ago(90), lastSeen: ago(4), attempts: 61, suspended: false },
      { id: 'u-3', emailMasked: '(anonymous)', fullName: 'Guest', username: 'anon-8f2a', mobileMasked: '—', signupAt: ago(12), lastSeen: ago(2), attempts: 9, suspended: false },
      { id: 'u-4', emailMasked: 's***@example.com', fullName: 'Sita M', username: 'sitam', mobileMasked: '91******45', signupAt: ago(400), lastSeen: ago(70), attempts: 310, suspended: true },
    ],
    tickets: [
      { id: 'T4001', user: 'u-2', subject: 'Progress missing on tablet', body: 'My saved attempts disappeared after clearing browser data.', status: 'open', assignee: '', notes: [] },
      { id: 'T4002', user: 'u-1', subject: 'Wrong answer key', body: 'NTPC 24 Jun Shift 1 question 4.', status: 'open', assignee: 'support@example.com', notes: [{ at: ago(6), by: 'support@example.com', text: 'Linked to report R1001.' }] },
      { id: 'T4003', user: 'u-4', subject: 'Account access', body: 'Unable to sign in after phone change.', status: 'closed', assignee: 'owner@example.com', notes: [] },
    ],
    roles: [
      { user_id: 'u-owner', email: 'owner@example.com', role: 'owner', createdBy: 'owner@example.com', createdAt: ago(500), aal: 'aal2' },
      { user_id: 'u-editor', email: 'editor@example.com', role: 'editor', createdBy: 'owner@example.com', createdAt: ago(300), aal: 'aal2' },
      { user_id: 'u-mod', email: 'moderator@example.com', role: 'moderator', createdBy: 'owner@example.com', createdAt: ago(250), aal: 'aal1' },
      { user_id: 'u-support', email: 'support@example.com', role: 'support', createdBy: 'owner@example.com', createdAt: ago(200), aal: 'aal2' },
      { user_id: 'u-view', email: 'viewer@example.com', role: 'viewer', createdBy: 'owner@example.com', createdAt: ago(100), aal: 'aal2' },
    ],
    audit: [
      { id: 'L1', at: ago(1), actor: 'owner@example.com', action: 'flag.set', targetType: 'feature_flags', targetId: 'ai_tutor_enabled', before: { value: false }, after: { value: true }, ip_hash: 'sha256:ab12' },
      { id: 'L2', at: ago(3), actor: 'owner@example.com', action: 'override.publish', targetType: 'question_overrides', targetId: 'O2001', before: {}, after: { status: 'published' }, ip_hash: 'sha256:ab12' },
      { id: 'L3', at: ago(8), actor: 'editor@example.com', action: 'override.submit', targetType: 'question_overrides', targetId: 'O2002', before: { status: 'draft' }, after: { status: 'review' }, ip_hash: 'sha256:cd34' },
    ],
    validatorIssues: [
      { qid: 'Q1000068628', description: 'All four options are empty (icon images dropped by scrape).', waived: false, kind: 'curated' },
      { qid: 'Q1000011500', description: 'Options B-D are blank.', waived: false, kind: 'curated' },
      { qid: 'Q1000011700', description: 'Option D is blank.', waived: false, kind: 'curated' },
      { qid: 'Q1000028313', description: 'Options A and B are both 10.', waived: false, kind: 'curated' },
      { qid: 'Q1000000121', description: 'Keyed answer option is empty (baseline).', waived: true, kind: 'baseline' },
    ],
    hindi: [
      { id: 'H6001', qid: 'Q1000079997', en: 'In uniform circular motion, the acceleration is:', hi: 'एकसमान वृत्तीय गति में त्वरण होता है:', status: 'pending' },
      { id: 'H6002', qid: 'Q1000038134', en: 'Which demonstrates the use of computers in scientific research?', hi: 'कौन-सा वैज्ञानिक अनुसंधान में कंप्यूटर के उपयोग को दर्शाता है?', status: 'pending' },
      { id: 'H6003', qid: 'Q1000011500', en: 'Who was the first person to reach the place?', hi: 'वहाँ पहुँचने वाला पहला व्यक्ति कौन था?', status: 'approved' },
    ],
    contentPages: [
      { slug: 'terms', title: 'Terms', body_md: '# Terms of use\n\nPractice data is provided as-is.', updatedBy: 'owner@example.com' },
      { slug: 'privacy', title: 'Privacy', body_md: '# Privacy\n\nAttempts are stored per account. Anonymous sessions are device-local unless you sign in.', updatedBy: 'owner@example.com' },
      { slug: 'refunds', title: 'Refunds', body_md: '# Refunds\n\nThe app is currently free.', updatedBy: 'owner@example.com' },
      { slug: 'about', title: 'About', body_md: '# About\n\nRRB & SSC mock practice.', updatedBy: 'owner@example.com' },
    ],
    stats: {
      Q1000068628: { attempts: 1820, correctRate: 0.31, skipRate: 0.12, avgSec: 43, dist: [9, 31, 44, 16] },
      Q1000028313: { attempts: 940, correctRate: 0.67, skipRate: 0.05, avgSec: 29, dist: [22, 8, 3, 67] },
      Q1000079997: { attempts: 610, correctRate: 0.72, skipRate: 0.04, avgSec: 35, dist: [4, 12, 72, 12] },
    },
  };
}
