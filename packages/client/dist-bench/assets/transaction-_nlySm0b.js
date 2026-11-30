// src/scenes/campaign/shared/transaction.ts
async function compensateAll(applied) {
	const errors = [];
	for (const { step, value } of [...applied].reverse()) try {
		await step.compensate(value);
	} catch (error) {
		errors.push({
			step: step.name,
			error
		});
	}
	return errors;
}
/** Builds a typed step (so `apply`'s result and `compensate`'s argument agree) for a plan. */
function step(definition) {
	return definition;
}
async function runTransaction(plan) {
	if (plan.preflight) {
		let allowed;
		try {
			allowed = await plan.preflight();
		} catch (error) {
			return {
				status: "failed",
				error,
				failedStep: "preflight",
				compensationErrors: []
			};
		}
		if (!allowed) return { status: "skipped" };
	}
	const applied = [];
	for (const one of plan.steps) try {
		applied.push({
			step: one,
			value: await one.apply()
		});
	} catch (error) {
		return {
			status: "failed",
			error,
			failedStep: one.name,
			compensationErrors: await compensateAll(applied)
		};
	}
	if (plan.visit && !plan.visit()) {
		if (plan.whenLeft === "compensate") return {
			status: "cancelled",
			compensated: true,
			compensationErrors: await compensateAll(applied)
		};
		return {
			status: "cancelled",
			compensated: false,
			compensationErrors: []
		};
	}
	let accepted = false;
	try {
		accepted = await plan.proceed();
	} catch {
		accepted = false;
	}
	if (accepted) return { status: "committed" };
	return {
		status: "refused",
		compensationErrors: await compensateAll(applied)
	};
}
export { step as n, runTransaction as t };
