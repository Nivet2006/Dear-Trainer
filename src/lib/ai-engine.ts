import { QuestionSubmission } from "../data/knowledge";

/**
 * Intelligent AI Co-Pilot for Dear Trainer
 * Grounded in the GCEM Knowledge Base (KNOWLEDGE_BASE.md / knowledge_base.json)
 */
export function generateTrainerDraft(question: QuestionSubmission): string {
  const { studentName, department, semester, topic, question: text } = question;
  const firstName = studentName.trim().split(" ")[0] || "Student";
  const cleanTopic = topic.toLowerCase();
  const qLower = text.toLowerCase();

  let diagnosticSection = "";
  let actionFrameworkSection = "";
  let challengeSection = "";

  if (cleanTopic.includes("public speaking") || cleanTopic.includes("presentation") || qLower.includes("nervous") || qLower.includes("stage")) {
    diagnosticSection = `Stage anxiety and physical tremors are not signs of weakness—they are simply an adrenaline surge (the body's natural fight-or-flight response). In technical college presentations, students often overwhelm their brain by trying to memorize entire scripts word-for-word rather than speaking to key concepts.`;
    actionFrameworkSection = `Here is your practical 3-step action plan to regain composure:
1. The 1-Minute Impromptu Daily Drill:
   - Pick a single familiar topic each evening (e.g., 'My Capstone Project' or 'Cloud Computing').
   - Speak for exactly 60 seconds into your phone audio recorder without pausing or scripting.
   - Listen back: tally any filler words ('um', 'like', 'basically') and observe your cadence. Doing this for 5 days drastically desensitizes you to stage fear.

2. The 4-7-8 Breathing Anchor:
   - 2 minutes before you walk up to present in your seminar hall or lab, inhale through your nose for 4 counts, hold for 7 counts, and exhale slowly through your mouth for 8 counts. This biologically resets your heart rate.

3. Rule of Three for Slides:
   - On each presentation slide, limit yourself to 3 bullet points maximum. Speak to the idea, don't read the slide text.`;
    challengeSection = `Your 5-Day Challenge: Record three 1-minute audio clips on any simple engineering topic this week. Notice how your breathing stabilizes with each recording.`;

  } else if (cleanTopic.includes("interview") || qLower.includes("interview") || qLower.includes("weakness") || qLower.includes("hr")) {
    diagnosticSection = `Campus placement interviews test clarity, self-awareness, and problem-solving attitude more than rote memory. HR interviewers ask situational questions to observe whether you can articulate your personal contributions clearly.`;
    actionFrameworkSection = `Structure your preparation with these two core GCEM frameworks:
1. The STAR Method for Behavioral Questions:
   - S (Situation): Briefly set the project background (15 seconds).
   - T (Task): State the exact objective assigned to you (10 seconds).
   - A (Action): Highlight the concrete decisions and actions YOU personally spearheaded (30 seconds).
   - R (Result): Share the measurable outcome and the lasting technical or personal lesson learned (15 seconds).

2. How to Explain a Weakness (Without Cliches):
   - Never say 'I am a perfectionist' or 'I work too hard'.
   - Pick a genuine, non-critical technical or habit area (e.g., 'Earlier I tended to hesitate asking for peer help when stuck in code').
   - Immediately follow with your proactive fix: 'To address this in my 6th sem lab project, I established a 30-minute rule: if I cannot solve a bug in 30 minutes, I reach out to my teammate or professor.'`;
    challengeSection = `Your Practice Challenge: Draft two STAR stories from your academic projects—one showing technical resilience, and one showing teamwork. Write them down and rehearse them aloud.`;

  } else if (cleanTopic.includes("communication") || qLower.includes("fluency") || qLower.includes("english") || qLower.includes("hesitat")) {
    diagnosticSection = `Transitioning to fluent English communication in an engineering college environment is an ongoing practice, not an innate talent. Remember: clarity is always more valuable than complex vocabulary. If the other person understands your technical idea, you have succeeded.`;
    actionFrameworkSection = `Here is your high-impact daily fluency routine:
1. The 45-Second Self-Introduction Framework:
   - Identity: Name, department (${department}), and semester (${semester}).
   - Current Learning: 1-2 core technologies or subjects you are actively exploring.
   - Genuine Passion: What problem in technology excites you.
   - Near-Term Goal: The role or project you are actively working towards.

2. Shadow Reading (5 Minutes Daily):
   - Choose a technology article or speech transcript. Read it aloud at a measured pace. This trains your tongue muscles for natural English phonetic transitions.

3. Low-Stakes Classroom Participation:
   - Aim to ask one simple question in every theory or lab class. Even saying 'Professor, could you clarify that last point?' builds public conversational stamina.`;
    challengeSection = `Your 7-Day Challenge: Practice your 45-second self-introduction in front of a mirror or camera until you can deliver it without looking down.`;

  } else if (cleanTopic.includes("group discussion") || cleanTopic.includes("gd") || qLower.includes("group")) {
    diagnosticSection = `In placement Group Discussions, recruiters are not looking for the loudest voice—they look for balance, synthesis, active listening, and the ability to steer the conversation forward constructively.`;
    actionFrameworkSection = `Apply the Active Listening Protocol:
1. Polite Interventions:
   - When the group is talking over each other, wait for a natural 1-second pause and say: 'I see valid points on both sides. Building on what [Name] mentioned regarding...'

2. The 3-Part GD Contribution:
   - Acknowledge a peer's point ('That is an insightful perspective on...').
   - Introduce a new angle or statistical example ('However, if we examine this from an implementation perspective...').
   - Conclude with a question to the room ('What do the rest of you think about this tradeoff?').`;
    challengeSection = `Your GD Practice: During your next peer study session, take 5 minutes to discuss a current tech topic and practice synthesizing two classmates' ideas before stating yours.`;

  } else if (cleanTopic.includes("confidence") || cleanTopic.includes("personality") || qLower.includes("confidence")) {
    diagnosticSection = `Confidence is not an emotion you wait to feel before taking action—it is a byproduct of taking small, repeated actions despite feeling uncertain.`;
    actionFrameworkSection = `Execute the GCEM 'Skill Mirror' Exercise:
1. Write 3 Genuine Strengths:
   - What do peers or faculty often ask you for help with? (e.g., debugging, organizing notes, patient explanation).
2. Isolate 1 Concrete Growth Area:
   - Pinpoint one specific behavior (e.g., 'I stay quiet during team meetings').
3. Commit to 1 Micro-Action:
   - 'In the next team project meeting, I will speak up within the first 10 minutes.'`;
    challengeSection = `Your Action: Complete your Skill Mirror write-up today and keep it visible near your study desk.`;

  } else {
    diagnosticSection = `Navigating college expectations, placements, and self-growth requires structured reflection. Every doubt you share is a stepping stone toward professional maturity.`;
    actionFrameworkSection = `Recommended Strategy:
1. Clarify the Core Constraint: What is the single biggest bottleneck you are experiencing right now?
2. Micro-Habit Loop: Break your goal into a 15-minute daily habit rather than an intimidating weekend overhaul.
3. Seek Targeted Feedback: Discuss this specific question with your soft-skills trainer during office hours or placement training.`;
    challengeSection = `Your Next Step: Pick one small technique mentioned above and practice it consistently for 3 consecutive days.`;
  }

  return `Dear ${firstName},

Thank you for reaching out to Dear Trainer. Your question reflects a genuine desire to grow, and it is a challenge shared by many students across ${department} in their ${semester} semester.

---
### 1. Understanding the Challenge
${diagnosticSection}

---
### 2. Actionable Guidance & Framework
${actionFrameworkSection}

---
### 3. Your Action Challenge
${challengeSection}

Remember: Soft skills are like muscle memory—they grow through small, frequent repetitions. Feel free to follow up after you try this out!

Warm regards,  
**Your Soft Skills Trainer**  
*GCEM Soft Skills Help Desk*`;
}

