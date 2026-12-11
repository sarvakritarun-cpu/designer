import { DEFAULT_FILTER_OPERATOR_LABELS } from './filters-operators'
import { collectFilterIssues, isFilterGroup } from './filters-query'
import type {
	FilterField,
	FilterGroupNode,
	FilterNode,
	FilterOperator,
	FilterOperatorArity,
	FilterQuery,
	FilterRule,
	FilterValueType
} from './filters-types'

/*
 * A server reader's view of the filter tree. Fields arrive as descriptions (the
 * shape `describeAuditQueryFields` returns), so this file knows no domain.
 */

export type FilterFieldKind =
	'text' | 'url' | 'number' | 'bool' | 'enum' | 'multi-enum' | 'date'

export interface FilterFieldDescription {
	key: string
	label: string
	group?: string
	kind: FilterFieldKind
	options?: readonly { value: string; label: string }[]
	/** Has a value at a compare time: the field becomes a Current / Previous branch. */
	previous?: boolean
	/** The only operators offered, in order; anything else is never emitted. */
	operators: readonly { value: string; arity: FilterOperatorArity }[]
}

/** Labels for the operators the default catalog lacks; a screen may reword them. */
export const FILTER_QUERY_AST_OPERATOR_LABELS: Record<string, string> = {
	...DEFAULT_FILTER_OPERATOR_LABELS,
	not_starts_with: 'does not start with',
	matches: 'matches pattern',
	not_matches: 'does not match pattern',
	exists: 'is measured',
	not_exists: 'is not measured',
	changed: 'changed',
	changed_to: 'changed to'
}

const FILTER_QUERY_AST_INVERSES: Record<string, string> = {
	is: 'is_not',
	is_not: 'is',
	contains: 'not_contains',
	not_contains: 'contains',
	starts_with: 'not_starts_with',
	not_starts_with: 'starts_with',
	matches: 'not_matches',
	not_matches: 'matches',
	empty: 'not_empty',
	not_empty: 'empty',
	exists: 'not_exists',
	not_exists: 'exists',
	eq: 'neq',
	neq: 'eq',
	gt: 'lte',
	lte: 'gt',
	gte: 'lt',
	lt: 'gte',
	between: 'not_between',
	not_between: 'between',
	is_any_of: 'is_none_of',
	is_none_of: 'is_any_of',
	has_any_of: 'has_none_of',
	has_none_of: 'has_any_of'
}

export const FILTER_SCOPE_LABELS = { current: 'Current', previous: 'Previous' } as const

/**
 * A screen's own value check (the reader's limits, a glob's wildcard count). The
 * message marks the chip; the same rule is left out of the emitted query.
 */
export type FilterRuleValueValidator = (rule: {
	field: FilterFieldDescription
	operator: string
	value: unknown
}) => string | null | undefined

export interface FilterFieldsFromDescriptionsOptions {
	operatorLabels?: Record<string, string>
	scopeLabels?: { current: string; previous: string }
	validateValue?: FilterRuleValueValidator
}

/** Why a filled-in value cannot run, before the screen's own check. */
function valueIssue(
	description: FilterFieldDescription,
	operator: string,
	arity: FilterOperatorArity,
	value: unknown,
	validateValue?: FilterRuleValueValidator
): string | null {
	if (arity === 'none') return null
	const values = Array.isArray(value) ? value : [value]
	if (
		description.kind === 'date' &&
		values.some((item) => parseFilterDay(item) === undefined)
	)
		return 'Enter a date as YYYY-MM-DD.'
	if (
		description.kind === 'number' &&
		values.some((item) => parseFilterNumber(item) === undefined)
	)
		return 'Enter a number.'
	if (
		(description.kind === 'text' || description.kind === 'url') &&
		values.some((item) => typeof item === 'string' && item.trim() === '')
	)
		return 'Enter a value.'
	return (
		validateValue?.({
			field: description,
			operator,
			value: normalizeValue(description, arity, value)
		}) || null
	)
}

const VALUE_TYPES: Record<FilterFieldKind, FilterValueType> = {
	text: 'text',
	url: 'text',
	number: 'number',
	date: 'text',
	bool: 'boolean',
	enum: 'select',
	'multi-enum': 'multiselect'
}

/** A finite number, or its trimmed numeric string; anything else is `undefined`. */
function parseFilterNumber(value: unknown): number | undefined {
	if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
	if (typeof value !== 'string' || value.trim() === '') return undefined
	const number = Number(value.trim())
	return Number.isFinite(number) ? number : undefined
}

/** A day typed as `yyyy-MM-dd`, or epoch milliseconds, as local-midnight epoch ms. */
export function parseFilterDay(value: unknown): number | undefined {
	if (typeof value === 'number')
		return Number.isSafeInteger(value) && value >= 0 ? value : undefined
	if (value instanceof Date) {
		const time = value.getTime()
		return Number.isNaN(time) ? undefined : time
	}
	const text =
		typeof value === 'string'
			? value
			: value && typeof value === 'object' && 'date' in value
				? (value as { date?: unknown }).date
				: undefined
	if (typeof text !== 'string') return undefined
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim())
	if (!match) return undefined
	const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
	const date = new Date(year, month - 1, day)
	return date.getMonth() === month - 1 && date.getDate() === day
		? date.getTime()
		: undefined
}

function buildOperators(
	description: FilterFieldDescription,
	labels: Record<string, string>
): FilterOperator[] {
	const offered = new Set(description.operators.map((operator) => operator.value))
	return description.operators.map((operator) => {
		const inverse = FILTER_QUERY_AST_INVERSES[operator.value]
		return {
			value: operator.value,
			label: labels[operator.value] ?? operator.value.replace(/_/g, ' '),
			arity: operator.arity,
			inverse: inverse && offered.has(inverse) ? inverse : undefined
		}
	})
}

function leafProps(
	description: FilterFieldDescription,
	operators: FilterOperator[],
	validateValue?: FilterRuleValueValidator
): Partial<FilterField> {
	return {
		type: VALUE_TYPES[description.kind],
		operators,
		options: description.options?.map((option) => ({ ...option })),
		placeholder: description.kind === 'date' ? 'YYYY-MM-DD' : undefined,
		validate: ({ value, operator, arity }) =>
			valueIssue(description, operator.value, arity, value, validateValue)
	}
}

/**
 * Field definitions for `Filters`. A field with a previous value is a branch with
 * Current and Previous leaves (`[key, scope]`); every other field is a leaf (`[key]`).
 */
export function createFilterFieldsFromDescriptions(
	descriptions: readonly FilterFieldDescription[],
	options: FilterFieldsFromDescriptionsOptions = {}
): FilterField[] {
	const labels = options.operatorLabels ?? FILTER_QUERY_AST_OPERATOR_LABELS
	const scopeLabels = options.scopeLabels ?? FILTER_SCOPE_LABELS
	return descriptions.map((description) => {
		const operators = buildOperators(description, labels)
		const shared = {
			id: description.key,
			label: description.label,
			description: description.group,
			keywords: description.group ? [description.group] : undefined
		}
		if (!description.previous)
			return { ...shared, ...leafProps(description, operators, options.validateValue) }
		return {
			...shared,
			fields: [
				{
					id: 'current',
					label: scopeLabels.current,
					...leafProps(description, operators, options.validateValue)
				},
				{
					id: 'previous',
					label: scopeLabels.previous,
					...leafProps(description, operators, options.validateValue)
				}
			]
		}
	})
}

export interface FilterAstRule {
	id?: string
	field: string
	operator: string
	value?: unknown
	scope?: 'current' | 'previous'
	negated?: boolean
	caseSensitive?: boolean
}

export interface FilterAstGroup {
	id?: string
	combinator: 'and' | 'or'
	rules: (FilterAstRule | FilterAstGroup)[]
}

/** The reader's query: `{ v: 1, dataset, root }` (DEC-C1's AST v1). */
export interface FilterAst<TDataset extends string = string> {
	v: 1
	dataset: TDataset
	root: FilterAstGroup
}

function normalizeValue(
	description: FilterFieldDescription,
	arity: FilterOperatorArity,
	value: unknown
): unknown {
	if (arity === 'none') return undefined
	const scalar = (item: unknown) => {
		if (description.kind === 'date') return parseFilterDay(item)
		if (description.kind === 'number') return parseFilterNumber(item) ?? item
		if (description.kind === 'bool' && (item === 'true' || item === 'false'))
			return item === 'true'
		return item
	}
	if (arity === 'one') return scalar(Array.isArray(value) ? value[0] : value)
	const list = (Array.isArray(value) ? value : [value]).map(scalar)
	return arity === 'range' ? list.slice(0, 2) : [...new Set(list)]
}

/**
 * The tree as the reader takes it. Incomplete rules (no operator, a missing or
 * half range, an invalid date), rules on unknown fields or operators the field
 * does not offer, and the groups they leave empty are all left out.
 */
export function filterQueryToAst<TDataset extends string>(
	dataset: TDataset,
	query: FilterQuery,
	descriptions: readonly FilterFieldDescription[],
	options: { validateValue?: FilterRuleValueValidator } = {}
): FilterAst<TDataset> {
	const byKey = new Map(descriptions.map((description) => [description.key, description]))

	const resolve = (rule: FilterRule) => {
		const last = rule.path[rule.path.length - 1]
		const scoped = rule.path.length > 1 && (last === 'current' || last === 'previous')
		const key = (scoped ? rule.path.slice(0, -1) : rule.path).join('.')
		const description = byKey.get(key)
		if (!description) return null
		if (scoped !== Boolean(description.previous)) return null
		const operator = description.operators.find((entry) => entry.value === rule.operator)
		if (!operator) return null
		return {
			description,
			operator,
			scope: (scoped ? last : 'current') as 'current' | 'previous'
		}
	}

	// Range bounds are typed first, so `reversed-range` compares numbers and days, and
	// an unparseable bound counts as missing (`incomplete-range`).
	const typeRange = (rule: FilterRule): FilterRule => {
		const resolved = resolve(rule)
		if (resolved?.operator.arity !== 'range' || !Array.isArray(rule.value)) return rule
		const { kind } = resolved.description
		if (kind !== 'number' && kind !== 'date') return rule
		const parse = kind === 'number' ? parseFilterNumber : parseFilterDay
		return { ...rule, value: rule.value.map((item: unknown) => parse(item)) }
	}
	const typeGroup = (group: FilterGroupNode): FilterGroupNode => ({
		...group,
		rules: (group.rules as FilterNode[]).map((child) =>
			isFilterGroup(child) ? typeGroup(child) : typeRange(child)
		)
	})
	const typed = typeGroup(query) as FilterQuery

	const dropped = new Set(
		collectFilterIssues(
			typed,
			(rule) => resolve(rule)?.operator.arity ?? 'one',
			(rule) => {
				const resolved = resolve(rule)
				if (!resolved) return null
				return valueIssue(
					resolved.description,
					resolved.operator.value,
					resolved.operator.arity,
					rule.value,
					options.validateValue
				)
			}
		)
			.filter((issue) => issue.reason !== 'empty-group')
			.map((issue) => issue.nodeId)
	)

	const walkRule = (rule: FilterRule): FilterAstRule | null => {
		if (dropped.has(rule.id)) return null
		const resolved = resolve(rule)
		if (!resolved) return null
		const value = normalizeValue(
			resolved.description,
			resolved.operator.arity,
			rule.value
		)
		const node: FilterAstRule = {
			id: rule.id,
			field: resolved.description.key,
			operator: resolved.operator.value,
			scope: resolved.scope
		}
		if (value !== undefined) node.value = value
		if (rule.negated) node.negated = true
		if (rule.caseSensitive !== undefined) node.caseSensitive = rule.caseSensitive
		return node
	}

	const walkGroup = (group: FilterGroupNode): FilterAstGroup | null => {
		const rules: FilterAstGroup['rules'] = []
		for (const child of group.rules as FilterNode[]) {
			const next = isFilterGroup(child) ? walkGroup(child) : walkRule(child)
			if (next) rules.push(next)
		}
		return rules.length > 0 ? { id: group.id, combinator: group.combinator, rules } : null
	}

	const root = walkGroup(typed) ?? {
		id: query.id,
		combinator: query.combinator,
		rules: []
	}
	return { v: 1, dataset, root }
}
