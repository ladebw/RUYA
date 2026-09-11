-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "SubscriptionTier" AS ENUM ('FREE', 'PLUS');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELED', 'INCOMPLETE');

-- CreateEnum
CREATE TYPE "InterpretationStyle" AS ENUM ('BALANCED', 'TRADITIONAL', 'PSYCHOLOGICAL', 'JUNGIAN', 'SYMBOLIC');

-- CreateEnum
CREATE TYPE "InterpretationStatus" AS ENUM ('PENDING', 'PROCESSING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "DreamSource" AS ENUM ('TEXT', 'VOICE', 'IMAGE');

-- CreateEnum
CREATE TYPE "ProcessingState" AS ENUM ('UPLOADED', 'PARSING', 'CHUNKING', 'EMBEDDING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "CopyrightStatus" AS ENUM ('PUBLIC_DOMAIN', 'LICENSED', 'CREATIVE_COMMONS', 'ORIGINAL_SUMMARY', 'CURATED_EXCERPT');

-- CreateEnum
CREATE TYPE "SymbolCategory" AS ENUM ('ANIMALS', 'PEOPLE', 'PLACES', 'NATURE', 'OBJECTS', 'ACTIONS', 'COLORS', 'NUMBERS', 'BODY', 'DEATH', 'BIRTH', 'TRAVEL', 'RELATIONSHIPS', 'RELIGION', 'WORK', 'FEAR', 'WATER', 'WEATHER', 'BUILDINGS', 'TRANSPORTATION', 'FOOD', 'CELESTIAL', 'OTHER');

-- CreateEnum
CREATE TYPE "Tradition" AS ENUM ('CLASSICAL_ARABIC', 'ISLAMIC', 'JUNGIAN', 'FREUDIAN', 'MODERN_PSYCHOLOGY', 'MYTHOLOGY', 'FOLKLORE', 'CULTURAL', 'RELIGIOUS', 'NEUROSCIENCE', 'GENERAL');

-- CreateEnum
CREATE TYPE "DreamRelationType" AS ENUM ('SIMILAR', 'RECURRING', 'THEMATIC', 'SEQUEL');

-- CreateEnum
CREATE TYPE "InsightKind" AS ENUM ('RECURRING_SYMBOL', 'RECURRING_PERSON', 'RECURRING_PLACE', 'EMOTIONAL_PATTERN', 'THEME_TREND', 'DREAM_FREQUENCY', 'CATEGORY_BREAKDOWN', 'STREAK');

-- CreateEnum
CREATE TYPE "PredictionOutcomeStatus" AS ENUM ('UNRESOLVED', 'ACCURATE', 'PARTIALLY_ACCURATE', 'INACCURATE', 'UNCLEAR');

-- CreateEnum
CREATE TYPE "JournalKind" AS ENUM ('DREAM_NOTE', 'INTUITION', 'SYNCHRONICITY', 'VISUALIZATION', 'REFLECTION');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('DREAM_REMINDER', 'WEEKLY_INSIGHT', 'RECURRING_PATTERN', 'NEW_REFERENCE', 'SUBSCRIPTION', 'SYSTEM');

-- CreateEnum
CREATE TYPE "AuthTokenPurpose" AS ENUM ('PASSWORD_RESET', 'EMAIL_VERIFICATION');

-- CreateEnum
CREATE TYPE "AIProviderName" AS ENUM ('DEEPSEEK', 'OPENAI', 'GEMINI', 'MOCK');

-- CreateEnum
CREATE TYPE "AIRequestStatus" AS ENUM ('SUCCESS', 'ERROR', 'RATE_LIMITED', 'TIMEOUT');

-- CreateEnum
CREATE TYPE "UsageKind" AS ENUM ('INTERPRETATION', 'DREAM_CREATED', 'EMBEDDING', 'EXPORT', 'SHARE_CARD');

-- CreateEnum
CREATE TYPE "ThemePreference" AS ENUM ('AUTOMATIC', 'DAWN', 'DAY', 'DUSK', 'NIGHT');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" TIMESTAMP(3),
    "passwordHash" TEXT,
    "image" TEXT,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "tier" "SubscriptionTier" NOT NULL DEFAULT 'FREE',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "themePreference" "ThemePreference" NOT NULL DEFAULT 'AUTOMATIC',
    "onboardingStep" INTEGER NOT NULL DEFAULT 0,
    "onboardingCompletedAt" TIMESTAMP(3),
    "onboardingGoals" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "onboardingAnswers" JSONB,
    "defaultInterpretationStyle" "InterpretationStyle" NOT NULL DEFAULT 'BALANCED',
    "aiPersonalizationEnabled" BOOLEAN NOT NULL DEFAULT true,
    "aiMemoryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "analyticsOptOut" BOOLEAN NOT NULL DEFAULT false,
    "shareCardsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "intuitionModuleEnabled" BOOLEAN NOT NULL DEFAULT true,
    "pushSubscription" JSONB,
    "lastLoginAt" TIMESTAMP(3),
    "suspendedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "purpose" "AuthTokenPurpose" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dream" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "normalizedText" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "dreamDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" "DreamSource" NOT NULL DEFAULT 'TEXT',
    "sleepQuality" INTEGER,
    "bedtime" TIMESTAMP(3),
    "wakeTime" TIMESTAMP(3),
    "moodAfterWaking" TEXT,
    "lucid" BOOLEAN NOT NULL DEFAULT false,
    "nightmare" BOOLEAN NOT NULL DEFAULT false,
    "recurring" BOOLEAN NOT NULL DEFAULT false,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "isDraft" BOOLEAN NOT NULL DEFAULT false,
    "wordCount" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "embedding" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[],
    "embeddingModel" TEXT,
    "defaultStyle" "InterpretationStyle" NOT NULL DEFAULT 'BALANCED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Dream_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DreamInterpretation" (
    "id" TEXT NOT NULL,
    "dreamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "style" "InterpretationStyle" NOT NULL,
    "status" "InterpretationStatus" NOT NULL DEFAULT 'READY',
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "overall" TEXT NOT NULL,
    "psychological" TEXT,
    "traditional" TEXT,
    "jungian" TEXT,
    "symbolic" TEXT,
    "detectedPeople" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "detectedPlaces" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "themes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reflectionQuestions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "disclaimers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "groundingScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "provider" TEXT,
    "model" TEXT,
    "promptVersion" TEXT NOT NULL DEFAULT 'v1',
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "generationMs" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DreamInterpretation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DreamSymbol" (
    "id" TEXT NOT NULL,
    "dreamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "symbolId" TEXT,
    "rawTerm" TEXT NOT NULL,
    "canonicalName" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "category" "SymbolCategory" NOT NULL DEFAULT 'OTHER',
    "occurrences" INTEGER NOT NULL DEFAULT 1,
    "salience" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "context" TEXT,
    "isNovel" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DreamSymbol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DreamEmotion" (
    "id" TEXT NOT NULL,
    "dreamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "intensity" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "valence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DreamEmotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DreamTheme" (
    "id" TEXT NOT NULL,
    "dreamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DreamTheme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DreamRelation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dreamAId" TEXT NOT NULL,
    "dreamBId" TEXT NOT NULL,
    "similarity" DOUBLE PRECISION NOT NULL,
    "relationType" "DreamRelationType" NOT NULL DEFAULT 'SIMILAR',
    "rationale" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DreamRelation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Symbol" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "canonicalName" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "SymbolCategory" NOT NULL DEFAULT 'OTHER',
    "languages" TEXT[] DEFAULT ARRAY['en']::TEXT[],
    "isCurated" BOOLEAN NOT NULL DEFAULT true,
    "popularity" INTEGER NOT NULL DEFAULT 0,
    "relatedSymbols" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Symbol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SymbolAlias" (
    "id" TEXT NOT NULL,
    "symbolId" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',

    CONSTRAINT "SymbolAlias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SymbolMeaning" (
    "id" TEXT NOT NULL,
    "symbolId" TEXT NOT NULL,
    "tradition" "Tradition" NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "meaning" TEXT NOT NULL,
    "positiveThemes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "negativeThemes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "contextRules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "referenceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SymbolMeaning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferenceDocument" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "publicationYear" INTEGER,
    "tradition" "Tradition" NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "copyrightStatus" "CopyrightStatus" NOT NULL DEFAULT 'PUBLIC_DOMAIN',
    "license" TEXT,
    "source" TEXT,
    "description" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "processingState" "ProcessingState" NOT NULL DEFAULT 'UPLOADED',
    "processingError" TEXT,
    "chunkCount" INTEGER NOT NULL DEFAULT 0,
    "checksum" TEXT,
    "filePath" TEXT,
    "mimeType" TEXT,
    "sizeBytes" INTEGER,
    "uploadedById" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReferenceDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferenceChunk" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "page" INTEGER,
    "chapter" TEXT,
    "section" TEXT,
    "content" TEXT NOT NULL,
    "tokenCount" INTEGER NOT NULL DEFAULT 0,
    "embedding" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[],
    "embeddingModel" TEXT,
    "symbolSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tradition" "Tradition",
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferenceChunk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferenceCitation" (
    "id" TEXT NOT NULL,
    "interpretationId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "chunkId" TEXT,
    "relevance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "excerpt" TEXT,
    "title" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "tradition" "Tradition" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferenceCitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dreamId" TEXT,
    "kind" "JournalKind" NOT NULL DEFAULT 'DREAM_NOTE',
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "mood" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Insight" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "InsightKind" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "symbolSlug" TEXT,
    "score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "isUserDataCorrelation" BOOLEAN NOT NULL DEFAULT true,
    "referenceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dismissedAt" TIMESTAMP(3),
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Insight_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prediction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "confidence" INTEGER NOT NULL DEFAULT 50,
    "targetDate" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "outcome" "PredictionOutcomeStatus" NOT NULL DEFAULT 'UNRESOLVED',
    "outcomeNote" TEXT,
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Prediction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PredictionOutcome" (
    "id" TEXT NOT NULL,
    "predictionId" TEXT NOT NULL,
    "status" "PredictionOutcomeStatus" NOT NULL,
    "note" TEXT,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PredictionOutcome_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PredictionRevision" (
    "id" TEXT NOT NULL,
    "predictionId" TEXT NOT NULL,
    "previousStatement" TEXT NOT NULL,
    "newStatement" TEXT NOT NULL,
    "reason" TEXT,
    "editedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PredictionRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dreamReminderEnabled" BOOLEAN NOT NULL DEFAULT false,
    "dreamReminderTime" TEXT NOT NULL DEFAULT '07:30',
    "weeklyInsightEnabled" BOOLEAN NOT NULL DEFAULT true,
    "recurringPatternEnabled" BOOLEAN NOT NULL DEFAULT true,
    "newReferenceEnabled" BOOLEAN NOT NULL DEFAULT false,
    "subscriptionEnabled" BOOLEAN NOT NULL DEFAULT true,
    "channelInApp" BOOLEAN NOT NULL DEFAULT true,
    "channelEmail" BOOLEAN NOT NULL DEFAULT false,
    "channelPush" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tier" "SubscriptionTier" NOT NULL DEFAULT 'FREE',
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "provider" TEXT,
    "providerReference" TEXT,
    "currentPeriodEnd" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "UsageKind" NOT NULL,
    "period" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsageRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "dreamId" TEXT,
    "provider" "AIProviderName" NOT NULL,
    "model" TEXT NOT NULL,
    "operation" TEXT NOT NULL DEFAULT 'interpretation',
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "cachedTokens" INTEGER NOT NULL DEFAULT 0,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "status" "AIRequestStatus" NOT NULL DEFAULT 'SUCCESS',
    "error" TEXT,
    "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminAuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "metadata" JSONB,
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeatureFlag" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeatureFlag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "RateLimitEntry" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "windowStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimitEntry_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "userId" TEXT,
    "anonymousId" TEXT,
    "props" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_tier_idx" ON "User"("tier");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE INDEX "User_status_idx" ON "User"("status");

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AuthToken_tokenHash_key" ON "AuthToken"("tokenHash");

-- CreateIndex
CREATE INDEX "AuthToken_userId_purpose_idx" ON "AuthToken"("userId", "purpose");

-- CreateIndex
CREATE INDEX "AuthToken_expiresAt_idx" ON "AuthToken"("expiresAt");

-- CreateIndex
CREATE INDEX "Dream_userId_dreamDate_idx" ON "Dream"("userId", "dreamDate" DESC);

-- CreateIndex
CREATE INDEX "Dream_userId_isFavorite_idx" ON "Dream"("userId", "isFavorite");

-- CreateIndex
CREATE INDEX "Dream_userId_isDraft_idx" ON "Dream"("userId", "isDraft");

-- CreateIndex
CREATE INDEX "Dream_userId_recurring_idx" ON "Dream"("userId", "recurring");

-- CreateIndex
CREATE INDEX "Dream_dreamDate_idx" ON "Dream"("dreamDate");

-- CreateIndex
CREATE INDEX "DreamInterpretation_dreamId_createdAt_idx" ON "DreamInterpretation"("dreamId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "DreamInterpretation_userId_createdAt_idx" ON "DreamInterpretation"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "DreamInterpretation_status_idx" ON "DreamInterpretation"("status");

-- CreateIndex
CREATE INDEX "DreamSymbol_userId_idx" ON "DreamSymbol"("userId");

-- CreateIndex
CREATE INDEX "DreamSymbol_symbolId_idx" ON "DreamSymbol"("symbolId");

-- CreateIndex
CREATE INDEX "DreamSymbol_slug_idx" ON "DreamSymbol"("slug");

-- CreateIndex
CREATE INDEX "DreamSymbol_category_idx" ON "DreamSymbol"("category");

-- CreateIndex
CREATE UNIQUE INDEX "DreamSymbol_dreamId_slug_key" ON "DreamSymbol"("dreamId", "slug");

-- CreateIndex
CREATE INDEX "DreamEmotion_userId_label_idx" ON "DreamEmotion"("userId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "DreamEmotion_dreamId_label_key" ON "DreamEmotion"("dreamId", "label");

-- CreateIndex
CREATE INDEX "DreamTheme_userId_label_idx" ON "DreamTheme"("userId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "DreamTheme_dreamId_label_key" ON "DreamTheme"("dreamId", "label");

-- CreateIndex
CREATE INDEX "DreamRelation_userId_similarity_idx" ON "DreamRelation"("userId", "similarity" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "DreamRelation_dreamAId_dreamBId_key" ON "DreamRelation"("dreamAId", "dreamBId");

-- CreateIndex
CREATE UNIQUE INDEX "Symbol_slug_key" ON "Symbol"("slug");

-- CreateIndex
CREATE INDEX "Symbol_category_idx" ON "Symbol"("category");

-- CreateIndex
CREATE INDEX "Symbol_canonicalName_idx" ON "Symbol"("canonicalName");

-- CreateIndex
CREATE INDEX "SymbolAlias_alias_idx" ON "SymbolAlias"("alias");

-- CreateIndex
CREATE UNIQUE INDEX "SymbolAlias_symbolId_alias_key" ON "SymbolAlias"("symbolId", "alias");

-- CreateIndex
CREATE INDEX "SymbolMeaning_tradition_idx" ON "SymbolMeaning"("tradition");

-- CreateIndex
CREATE UNIQUE INDEX "SymbolMeaning_symbolId_tradition_locale_key" ON "SymbolMeaning"("symbolId", "tradition", "locale");

-- CreateIndex
CREATE INDEX "ReferenceDocument_enabled_processingState_idx" ON "ReferenceDocument"("enabled", "processingState");

-- CreateIndex
CREATE INDEX "ReferenceDocument_tradition_idx" ON "ReferenceDocument"("tradition");

-- CreateIndex
CREATE INDEX "ReferenceDocument_language_idx" ON "ReferenceDocument"("language");

-- CreateIndex
CREATE INDEX "ReferenceChunk_documentId_ordinal_idx" ON "ReferenceChunk"("documentId", "ordinal");

-- CreateIndex
CREATE INDEX "ReferenceChunk_symbolSlugs_idx" ON "ReferenceChunk" USING GIN ("symbolSlugs");

-- CreateIndex
CREATE INDEX "ReferenceChunk_keywords_idx" ON "ReferenceChunk" USING GIN ("keywords");

-- CreateIndex
CREATE UNIQUE INDEX "ReferenceChunk_documentId_ordinal_key" ON "ReferenceChunk"("documentId", "ordinal");

-- CreateIndex
CREATE INDEX "ReferenceCitation_interpretationId_idx" ON "ReferenceCitation"("interpretationId");

-- CreateIndex
CREATE INDEX "ReferenceCitation_documentId_idx" ON "ReferenceCitation"("documentId");

-- CreateIndex
CREATE INDEX "JournalEntry_userId_occurredAt_idx" ON "JournalEntry"("userId", "occurredAt" DESC);

-- CreateIndex
CREATE INDEX "JournalEntry_userId_kind_idx" ON "JournalEntry"("userId", "kind");

-- CreateIndex
CREATE INDEX "Insight_userId_kind_idx" ON "Insight"("userId", "kind");

-- CreateIndex
CREATE INDEX "Insight_userId_generatedAt_idx" ON "Insight"("userId", "generatedAt" DESC);

-- CreateIndex
CREATE INDEX "Prediction_userId_targetDate_idx" ON "Prediction"("userId", "targetDate");

-- CreateIndex
CREATE INDEX "Prediction_userId_outcome_idx" ON "Prediction"("userId", "outcome");

-- CreateIndex
CREATE INDEX "PredictionOutcome_predictionId_recordedAt_idx" ON "PredictionOutcome"("predictionId", "recordedAt" DESC);

-- CreateIndex
CREATE INDEX "PredictionRevision_predictionId_editedAt_idx" ON "PredictionRevision"("predictionId", "editedAt");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_key" ON "NotificationPreference"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_userId_key" ON "Subscription"("userId");

-- CreateIndex
CREATE INDEX "Subscription_tier_status_idx" ON "Subscription"("tier", "status");

-- CreateIndex
CREATE INDEX "UsageRecord_kind_period_idx" ON "UsageRecord"("kind", "period");

-- CreateIndex
CREATE UNIQUE INDEX "UsageRecord_userId_kind_period_key" ON "UsageRecord"("userId", "kind", "period");

-- CreateIndex
CREATE INDEX "AIRequest_createdAt_idx" ON "AIRequest"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "AIRequest_provider_model_idx" ON "AIRequest"("provider", "model");

-- CreateIndex
CREATE INDEX "AIRequest_userId_idx" ON "AIRequest"("userId");

-- CreateIndex
CREATE INDEX "AIRequest_status_idx" ON "AIRequest"("status");

-- CreateIndex
CREATE INDEX "AdminAuditLog_createdAt_idx" ON "AdminAuditLog"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "AdminAuditLog_actorId_idx" ON "AdminAuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AdminAuditLog_action_idx" ON "AdminAuditLog"("action");

-- CreateIndex
CREATE INDEX "AdminAuditLog_targetType_targetId_idx" ON "AdminAuditLog"("targetType", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "FeatureFlag_key_key" ON "FeatureFlag"("key");

-- CreateIndex
CREATE INDEX "FeatureFlag_enabled_idx" ON "FeatureFlag"("enabled");

-- CreateIndex
CREATE INDEX "RateLimitEntry_expiresAt_idx" ON "RateLimitEntry"("expiresAt");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_name_createdAt_idx" ON "AnalyticsEvent"("name", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "AnalyticsEvent_createdAt_idx" ON "AnalyticsEvent"("createdAt" DESC);

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dream" ADD CONSTRAINT "Dream_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DreamInterpretation" ADD CONSTRAINT "DreamInterpretation_dreamId_fkey" FOREIGN KEY ("dreamId") REFERENCES "Dream"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DreamInterpretation" ADD CONSTRAINT "DreamInterpretation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DreamSymbol" ADD CONSTRAINT "DreamSymbol_dreamId_fkey" FOREIGN KEY ("dreamId") REFERENCES "Dream"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DreamSymbol" ADD CONSTRAINT "DreamSymbol_symbolId_fkey" FOREIGN KEY ("symbolId") REFERENCES "Symbol"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DreamEmotion" ADD CONSTRAINT "DreamEmotion_dreamId_fkey" FOREIGN KEY ("dreamId") REFERENCES "Dream"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DreamTheme" ADD CONSTRAINT "DreamTheme_dreamId_fkey" FOREIGN KEY ("dreamId") REFERENCES "Dream"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DreamRelation" ADD CONSTRAINT "DreamRelation_dreamAId_fkey" FOREIGN KEY ("dreamAId") REFERENCES "Dream"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DreamRelation" ADD CONSTRAINT "DreamRelation_dreamBId_fkey" FOREIGN KEY ("dreamBId") REFERENCES "Dream"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SymbolAlias" ADD CONSTRAINT "SymbolAlias_symbolId_fkey" FOREIGN KEY ("symbolId") REFERENCES "Symbol"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SymbolMeaning" ADD CONSTRAINT "SymbolMeaning_symbolId_fkey" FOREIGN KEY ("symbolId") REFERENCES "Symbol"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceDocument" ADD CONSTRAINT "ReferenceDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceChunk" ADD CONSTRAINT "ReferenceChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ReferenceDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceCitation" ADD CONSTRAINT "ReferenceCitation_interpretationId_fkey" FOREIGN KEY ("interpretationId") REFERENCES "DreamInterpretation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceCitation" ADD CONSTRAINT "ReferenceCitation_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ReferenceDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceCitation" ADD CONSTRAINT "ReferenceCitation_chunkId_fkey" FOREIGN KEY ("chunkId") REFERENCES "ReferenceChunk"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_dreamId_fkey" FOREIGN KEY ("dreamId") REFERENCES "Dream"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Insight" ADD CONSTRAINT "Insight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prediction" ADD CONSTRAINT "Prediction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PredictionOutcome" ADD CONSTRAINT "PredictionOutcome_predictionId_fkey" FOREIGN KEY ("predictionId") REFERENCES "Prediction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PredictionRevision" ADD CONSTRAINT "PredictionRevision_predictionId_fkey" FOREIGN KEY ("predictionId") REFERENCES "Prediction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIRequest" ADD CONSTRAINT "AIRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminAuditLog" ADD CONSTRAINT "AdminAuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "AnalyticsEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
