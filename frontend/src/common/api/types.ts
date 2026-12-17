import type { components } from '../../api-types/schema';

type Schemas = components['schemas'];

export type SafetyFlag = Schemas['SafetyFlag'];
export type MetaData = Schemas['MetaData'];
export type TriggerCategory = Schemas['TriggerCategory'];
export type TriggerCatalogItem = Schemas['TriggerCatalogItem'];

export type RegisterRequest = Schemas['RegisterRequest'];
export type LoginRequest = Schemas['LoginRequest'];
export type AuthUser = Schemas['AuthUser'];
export type MeProfile = Schemas['MeProfile'];
export type ConsentRequest = Schemas['ConsentRequest'];
export type UpdateSettingsRequest = Schemas['UpdateSettingsRequest'];
export type DeleteMeRequest = Schemas['DeleteMeRequest'];

export type CreateCheckinRequest = Schemas['CreateCheckinRequest'];
export type CreateCheckinData = Schemas['CreateCheckinData'];
export type CheckinItem = Schemas['CheckinItem'];
export type LatestCheckinData = Schemas['LatestCheckinResponse']['data'];
export type CheckinListData = Schemas['CheckinListResponse']['data'];
export type SetTriggersRequest = Schemas['SetTriggersRequest'];
export type SetTriggersData = Schemas['SetTriggersResponse']['data'];

export type CopingType = Schemas['CopingType'];
export type CopingSuggestionItem = Schemas['CopingSuggestionItem'];
export type CopingContextSnapshot = Schemas['CopingContextSnapshot'];
export type CopingSuggestionsData = Schemas['CopingSuggestionsResponse']['data'];
export type CreateCopingRatingRequest = Schemas['CreateCopingRatingRequest'];
export type CreatedCopingRatingData = Schemas['CreatedCopingRatingData'];
export type CopingStatsData = Schemas['CopingStatsData'];

export type HelpGuideData = Schemas['HelpGuideData'];
export type CalmingStepGroup = Schemas['CalmingStepGroup'];

export type UpsertReflectionRequest = Schemas['UpsertReflectionRequest'];
export type ReflectionItem = Schemas['ReflectionItem'];
export type DaySummaryData = Schemas['DaySummaryData'];

export type Who5Option = Schemas['Who5Option'];
export type Who5QuestionItem = Schemas['Who5QuestionItem'];
export type Who5CatalogData = Schemas['Who5CatalogData'];
export type CreateAssessmentRequest = Schemas['CreateAssessmentRequest'];
export type AssessmentItem = Schemas['AssessmentItem'];
export type AssessmentsHistoryData = Schemas['AssessmentsHistoryResponse']['data'];

export type TrendRange = Schemas['TrendRange'];
export type TrendPoint = Schemas['TrendPoint'];
export type TrendsData = Schemas['TrendsData'];

export type InsightType = Schemas['InsightType'];
export type InsightStatus = Schemas['InsightStatus'];
export type InsightPublicItem = Schemas['InsightPublicItem'];
export type InsightSolutionItem = Schemas['InsightSolutionItem'];
export type InsightsDailyData = Schemas['InsightsDailyData'];
export type InsightExplanationData = Schemas['InsightExplanationData'];
