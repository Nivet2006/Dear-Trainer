export interface QuestionSubmission {
  id: string;
  studentName: string;
  collegeEmail: string;
  department: string;
  semester: string;
  topic: string;
  question: string;
  status: "New" | "In review" | "Answered";
  submittedAt: string;
  trainerAnswer?: string;
  answeredAt?: string;
  aiSuggestedNotes?: string;
  isPublicFAQ?: boolean;
}

export interface TopicItem {
  id: string;
  name: string;
  icon: string;
  summary: string;
  details: string[];
}

export interface LearningModule {
  id: string;
  category: string;
  title: string;
  timeGuideline?: string;
  summary: string;
  steps: { label: string; detail: string }[];
}


export const DEPARTMENTS = [
  "Computer Science & Engineering",
  "Information Science & Engineering",
  "Electronics & Communication Engineering",
  "Aeronautical Engineering",
  "Artificial Intelligence & Machine Learning",
  "Basic Science",
  "Commerce",
  "MBA",
  "Other",
] as const;

export const SEMESTERS = [
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
  "Other",
] as const;

export const TOPICS: TopicItem[] = [
  {
    id: "communication-skills",
    name: "Communication Skills",
    icon: "💬",
    summary: "Speak clearly, listen actively and express your ideas with confidence.",
    details: [
      "Verbal and non-verbal communication",
      "Overcoming vernacular language hesitation",
      "Everyday clarity and active listening",
      "Expressing technical ideas simply"
    ]
  },
  {
    id: "confidence-personality",
    name: "Confidence & Personality",
    icon: "🌱",
    summary: "Build self-awareness, positive habits and a professional attitude.",
    details: [
      "Self-awareness and objective reflection",
      "Growth mindset & beating imposter syndrome",
      "Professional demeanor and daily posture",
      "Constructive self-image"
    ]
  },
  {
    id: "public-speaking",
    name: "Public Speaking",
    icon: "🎤",
    summary: "Manage stage fear, structure your thoughts and present effectively.",
    details: [
      "Physiological stage anxiety & breathing control",
      "JAM (Just-A-Minute) impromptu drills",
      "Speech structure (Hook, Body, Conclusion)",
      "Vocal pacing & eliminating filler words"
    ]
  },
  {
    id: "presentation-skills",
    name: "Presentation Skills",
    icon: "📊",
    summary: "Design compelling visual aids and deliver technical seminar defense with ease.",
    details: [
      "Slide deck clarity (less text, strong visuals)",
      "Technical project defense and lab viva mastery",
      "Audience engagement and handling tricky questions"
    ]
  },
  {
    id: "group-discussion",
    name: "Group Discussion",
    icon: "👥",
    summary: "Initiating, contributing, listening, building on ideas and summarising.",
    details: [
      "Effective opening and topic framing",
      "Polite intervention without shouting",
      "Synthesizing peer viewpoints",
      "Balanced closing summaries"
    ]
  },
  {
    id: "interview-skills",
    name: "Interview Skills",
    icon: "🧭",
    summary: "Self-introduction, HR questions, STAR framework and mock interview preparation.",
    details: [
      "The 45–60s crisp self-introduction",
      "STAR framework for behavioral answers",
      "Addressing weaknesses without self-sabotage",
      "Placement drive situational questions"
    ]
  },
  {
    id: "resume-linkedin",
    name: "Resume & LinkedIn",
    icon: "📄",
    summary: "Resume basics, achievement statements, profile building and professional presence.",
    details: [
      "ATS-compliant single page formats",
      "Action-verb bullet points with metrics",
      "Showcasing student projects & GitHub links",
      "LinkedIn networking etiquette"
    ]
  },
  {
    id: "teamwork-leadership",
    name: "Teamwork & Leadership",
    icon: "🤝",
    summary: "Collaboration, conflict handling, accountability and leading with initiative.",
    details: [
      "Peer accountability in final year projects",
      "De-escalating team disagreements",
      "Task delegation and active follow-up"
    ]
  },
  {
    id: "time-management",
    name: "Time Management",
    icon: "⏱️",
    summary: "Prioritising, planning, avoiding procrastination and managing commitments.",
    details: [
      "Eisenhower Matrix (Urgent vs Important)",
      "Balancing semester internals with placement prep",
      "Beating procrastination with 25-min pomodoros"
    ]
  },
  {
    id: "professional-etiquette",
    name: "Professional Etiquette",
    icon: "✨",
    summary: "Email writing, workplace behaviour, teamwork and professional conduct.",
    details: [
      "Formal email drafting to professors & recruiters",
      "Meeting punctuality and digital communication hygiene",
      "Cross-cultural and gender-inclusive etiquette"
    ]
  },
  {
    id: "other-soft-skills",
    name: "Other soft-skills doubt",
    icon: "💡",
    summary: "Any other question related to personal growth, campus life, or professional preparation.",
    details: [
      "Custom questions spanning multiple domains",
      "Personal guidance and habit building"
    ]
  }
];

export const LEARNING_MODULES: LearningModule[] = [
  {
    id: "self-intro",
    category: "COMMUNICATION",
    title: "Build a clear self-introduction",
    timeGuideline: "45–60 seconds",
    summary: "Prepare a concise pitch that highlights who you are, what you are learning, what interests you, and your career direction.",
    steps: [
      { label: "1. Identity & Year", detail: "Name, current semester, and department at GCEM." },
      { label: "2. Current Focus", detail: "Core technologies, key subjects, or ongoing projects." },
      { label: "3. Genuine Interest", detail: "Specific domain you find fascinating (e.g. AI, VLSI, Cloud)." },
      { label: "4. Near-Term Goal", detail: "What you are actively preparing for or striving towards." }
    ]
  },
  {
    id: "star-method",
    category: "INTERVIEWS",
    title: "Practise with STAR",
    summary: "Structure real-world examples to answer behavioral interview questions with clarity and impact.",
    steps: [
      { label: "S - Situation", detail: "Set the context and the problem you were facing." },
      { label: "T - Task", detail: "State the specific responsibility or goal given to you." },
      { label: "A - Action", detail: "Describe the concrete actions YOU personally took." },
      { label: "R - Result", detail: "Share the measurable outcome and key lesson learned." }
    ]
  },
  {
    id: "one-minute-drill",
    category: "PUBLIC SPEAKING",
    title: "Try the 1-minute practice",
    summary: "Overcome speech anxiety and cut down filler words with a daily recorded impromptu drill.",
    steps: [
      { label: "1. Pick a Topic", detail: "Choose an everyday topic (e.g., 'My favourite book' or 'Smart Cities')." },
      { label: "2. Speak 60 Seconds", detail: "Start speaking without stopping or using scripts." },
      { label: "3. Record & Review", detail: "Listen to the recording; count 'um's, 'ah's, and observe your pace." },
      { label: "4. Repeat Daily", detail: "Practice once a day for 7 days to feel immediate confidence." }
    ]
  },
  {
    id: "skill-mirror",
    category: "SELF-AWARENESS",
    title: "Make a skill mirror",
    summary: "Conduct an honest, constructive self-audit to establish a simple weekly improvement habit.",
    steps: [
      { label: "3 Strengths", detail: "Write down 3 qualities you genuinely do well." },
      { label: "1 Growth Area", detail: "Identify one specific skill gap limiting your progress." },
      { label: "1 Micro-Action", detail: "Commit to one small practice step to execute this week." }
    ]
  },
  {
    id: "active-listening",
    category: "TEAMWORK",
    title: "Practise active listening",
    summary: "Elevate your group discussions and teamwork by understanding before reacting.",
    steps: [
      { label: "1. Total Attention", detail: "Listen without interrupting or mentally preparing your reply." },
      { label: "2. Paraphrase", detail: "Briefly reflect back what the speaker said to confirm alignment." },
      { label: "3. Clarify", detail: "Ask one thoughtful follow-up question to deepen the conversation." }
    ]
  },
  {
    id: "email-blueprint",
    category: "PROFESSIONALISM",
    title: "Write a clear email",
    summary: "Draft professional, respectful emails to faculty, recruiters, and placement coordinators.",
    steps: [
      { label: "Subject", detail: "Concise, meaningful, and specific (e.g. 'Leave Request - John Doe - CSE 5th Sem')." },
      { label: "Salutation", detail: "Formal and polite greeting ('Dear Professor / Respected Sir/Ma'am')." },
      { label: "Purpose", detail: "State your reason for writing in the very first sentence." },
      { label: "Details & Sign-off", detail: "Include essential bullet points and sign with your Name, USN, and Dept." }
    ]
  }
];


export const INITIAL_QUESTIONS: QuestionSubmission[] = [
  {
    id: "demo-q1",
    studentName: "Aditi Rao",
    collegeEmail: "aditi.ece@gcem.edu.in",
    department: "Electronics & Communication Engineering",
    semester: "5th",
    topic: "Public Speaking",
    question: "How do I stop getting nervous during presentations? My hands tremble and my mind goes blank even when I know the technical content well.",
    status: "New",
    submittedAt: "2026-11-06T10:30:00Z"
  },
  {
    id: "demo-q2",
    studentName: "Rohan Kumar",
    collegeEmail: "rohan.cse@gcem.edu.in",
    department: "Computer Science & Engineering",
    semester: "7th",
    topic: "Interview Skills",
    question: "How should I explain a weakness in an HR interview without sounding incompetent or using fake answers like 'I work too hard'?",
    status: "In review",
    submittedAt: "2026-11-05T14:15:00Z"
  },
  {
    id: "demo-q3",
    studentName: "Sneha Patil",
    collegeEmail: "sneha.aero@gcem.edu.in",
    department: "Aeronautical Engineering",
    semester: "3rd",
    topic: "Communication Skills",
    question: "How can I improve my English fluency? In my home town I spoke mostly Kannada, and now in college I hesitate when speaking in group discussions.",
    status: "Answered",
    submittedAt: "2026-11-04T09:00:00Z",
    trainerAnswer: "Hello Sneha! First, give yourself credit: transitioning from your regional language to English in college is a commendable journey, and almost every student experiences this initial hesitation.\n\nHere is your practical 3-step action plan:\n1. 1-Minute Daily Voice Journal: Each evening, talk into your phone recorder for 60 seconds about what you did today in simple English. Do not stop to correct grammar while recording.\n2. Shadow Reading: Pick an article or a TED talk transcript. Read it aloud for 5 minutes daily. This builds tongue-muscle memory for natural pronunciation.\n3. The 'Clarity Over Perfection' Mindset: In GDs, use short 4-word sentences rather than complex sentences. Start by simply agreeing and adding one point: 'I agree with Rohan, and I would like to add...'\n\nTry the 1-minute voice journal for the next 5 days. You will notice your hesitation dropping significantly!",
    answeredAt: "2026-11-04T16:30:00Z"
  }
];

