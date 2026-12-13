export type SupportLevel = 1 | 2 | 3;

export type SpeechLevel = 'Não-verbal' | 'Sons/Sílabas' | 'Ecolalia' | 'Frases';

export interface InitialGuideStep {
  stepNumber: 1 | 2 | 3 | 4;
  specialty: string;
  title: string;
  practicalAction: string;
  whyFirst: string;
}

export interface AvoidItem {
  mistake: string;
  reason: string;
}

export interface InitialGuide {
  generatedAt: string;
  understandingToday: string;
  whatToDoToday: InitialGuideStep[];
  whatToAvoid: AvoidItem[];
}

export interface ChildProfile {
  id: string;
  name: string;
  age: string;
  supportLevel: SupportLevel;
  speechLevel: SpeechLevel;
  behaviors: string[];
  behaviorNotes: string;
  hyperfocuses: string;
  sensoryTriggers: string;
  diagnosesAndMeds: string;
  createdAt: string;
  updatedAt: string;
  initialGuide?: InitialGuide;
  guideHistory?: InitialGuide[];
}

export interface DailyTrailStep {
  stepNumber: 1 | 2 | 3 | 4;
  specialty: string;
  durationMinutes: number;
  headline: string;
  exactInstructions: string;
  hyperfocusBridge: string;
  doneCue: string;
}

export interface DailyTrailResult {
  id?: string;
  goal: string;
  trailTitle: string;
  totalMinutes: number;
  preparationTip: string;
  steps: DailyTrailStep[];
  completedSteps?: number[];
  generatedAt: string;
}

export interface MediaActionStep {
  stepNumber: 1 | 2 | 3 | 4;
  specialty: string;
  phaseLabel: string;
  instruction: string;
  practicalExample: string;
}

export interface MediaAnalysisResult {
  id: string;
  createdAt: string;
  mediaKind: 'video' | 'audio' | 'image';
  contextNotes: string;
  observedSummary: string;
  emotionalState: string;
  actionPlan: MediaActionStep[];
  avoidRightNow: string[];
  hasStoredMedia?: boolean;
  mediaMimeType?: string;
}

export interface TVPromptItem {
  title: string;
  cue: string;
  spokenPhrase: string;
}

export interface TVAdaptationPack {
  hyperfocusTheme: string;
  speechPrompts: TVPromptItem[];
  emotionPrompts: TVPromptItem[];
}

export interface CrisisLogEntry {
  id: string;
  childId: string;
  dateISO: string;
  trigger: string;
  durationMinutes: number;
  sleepQuality: 'Bom' | 'Agitado' | 'Fragmentado';
  feedingNote: string;
  whatHelped: string;
  notes: string;
}

export interface MedicalReportResult {
  generatedAt: string;
  headerSummary: string;
  clinicalObservations: {
    sensoryAndRoutine: string;
    behavioralPatterns: string;
    communicationEvolution: string;
    biologicalAndMeds: string;
  };
  questionsForDoctor: string[];
  printableText: string;
}

export type SpecialistVoiceKey =
  | 'atendente'
  | 'to'
  | 'psico'
  | 'fono'
  | 'psiquiatra'
  | 'pedagoga'
  | 'nutri';

export interface MediaComparisonResult {
  generatedAt: string;
  beforeId: string;
  afterId: string;
  evolutionSummary: string;
  improvementsObserved: string[];
  attentionPoints: string[];
  nextRecommendedStep: string;
  spokenComparison: string;
}

export type CalmStatus = 'calmo' | 'em_regulacao' | 'agitado';

export type PatientVisualMatch =
  | 'match'
  | 'adult_detected'
  | 'static_photo_detected'
  | 'other_registered_child'
  | 'unrecognized_child'
  | 'no_person_visible'
  | 'no_camera';

export type ProgressTrend = 'evoluindo' | 'estavel' | 'regredindo' | 'avaliacao_inicial';

export interface ProgressEvaluation {
  trend: ProgressTrend;
  headline: string;
  careOpinion: string;
  evidenceObserved: string;
  nextAdjustment: string;
}

export interface CaregiverExerciseGuide {
  title: string;
  goal: string;
  durationMinutes: number;
  stepByStep: string[];
  howToPraise: string;
  avoidMistake: string;
}

export interface InteractiveObjectShowcase {
  id: string;
  name: string;
  category: string;
  iconKey: string;
  accentColor: string;
  bgColor: string;
  interactionPrompt: string;
  spokenPhrase?: string;
  svgMarkup?: string;
}

export type ClinicalToolType =
  | 'consulta'
  | 'objeto_favorito'
  | 'respiracao'
  | 'termometro'
  | 'fono_gestos'
  | 'primeiro_depois';

export interface TVConsultationState {
  active: boolean;
  specialistKey: SpecialistVoiceKey;
  specialistLabel: string;
  childName: string;
  caregiverName: string;
  patientSpeech: string;
  caregiverGuidance: string;
  interactionCue: string;
  calmStatus: CalmStatus;
  evaluationSummary: string;
  comparisonWithPrevious: string;
  patientVisualMatch?: PatientVisualMatch;
  visualIdentitySummary?: string;
  matchedChildName?: string;
  activeClinicalTool?: ClinicalToolType;
  shownObject?: InteractiveObjectShowcase | null;
  progressEvaluation?: ProgressEvaluation | null;
  caregiverExercise?: CaregiverExerciseGuide | null;
  sensoryLevel?: 1 | 2 | 3 | 4 | 5;
  breathingActive?: boolean;
  fonoCue?: { title: string; instruction: string; gesture: string } | null;
  sessionCycle: number;
  needsRepeatSession: boolean;
  didSwitchSpecialist: boolean;
  handoffNote?: string;
  cameraActive: boolean;
  cameraPreviewDataUrl?: string;
  cameraFrameTs?: number;
  updatedAt: number;
}

export interface AttendantMessage {
  id: string;
  role: 'user' | 'assistant';
  specialistKey: SpecialistVoiceKey;
  specialistLabel: string;
  routingReason?: string;
  handoffFromLabel?: string;
  didSwitchSpecialist?: boolean;
  questionText: string;
  spokenExplanation?: string;
  patientSpeech?: string;
  caregiverGuidance?: string;
  interactionCue?: string;
  calmStatus?: CalmStatus;
  evaluationSummary?: string;
  comparisonWithPrevious?: string;
  patientVisualMatch?: PatientVisualMatch;
  visualIdentitySummary?: string;
  matchedChildName?: string;
  progressEvaluation?: ProgressEvaluation;
  caregiverExercise?: CaregiverExerciseGuide;
  shownObject?: InteractiveObjectShowcase;
  needsRepeatSession?: boolean;
  repeatReason?: string;
  sessionCycle?: number;
  usedCamera?: boolean;
  practicalSummarySteps?: string[];
  followUpSuggestions?: string[];
  createdAt: string;
}

export interface ConsultationChronologicalSession {
  sessionLabel: string;
  timestamp: string;
  specialist: string;
  contextOrTrigger: string;
  visualAndClinicalObservation: string;
  calmProgression: string;
  interventionApplied: string;
  patientResponse: string;
}

export interface DetailedConsultationReport {
  generatedAt: string;
  reportTitle: string;
  patientIdentification: string;
  consultationOverview: string;
  chronologicalSessions: ConsultationChronologicalSession[];
  clinicalDomains: {
    sensoryRegulation: string;
    behavioralAndEmotional: string;
    communicationAndSpeech: string;
    sleepFeedingAndMeds: string;
  };
  comparativeEvolution: string;
  whatCalmedPatient: string[];
  whatIncreasedAgitation: string[];
  pointsForMedicalEvaluation: string[];
  suggestedDoctorQuestions: string[];
  printableFormattedDocument: string;
  spokenSummary: string;
}

