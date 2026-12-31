import { A as info, C as stringbool, S as string, T as prettifyError, _ as boolean, b as number, g as array, h as _enum, m as ZodDefault, n as describeConfigTarget, p as escapeStringRegexp, r as ConfigError, t as composeConfigGet, v as literal, w as union, x as object, y as never } from "./config.js";
// node_modules/conventional-commits-parser/dist/regex.js
var nomatchRegex = /(?!.*)/;
function escape(string) {
	return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function joinOr(parts) {
	return parts.map((val) => typeof val === "string" ? escape(val.trim()) : val.source).filter(Boolean).join("|");
}
function getNotesRegex(noteKeywords, notesPattern) {
	if (!noteKeywords) return nomatchRegex;
	const noteKeywordsSelection = joinOr(noteKeywords);
	if (!notesPattern) return new RegExp(`^(?:\\*\\s+)?(${noteKeywordsSelection}):\\s*(.*)`, "i");
	return notesPattern(noteKeywordsSelection);
}
function getReferencePartsRegex(issuePrefixes, issuePrefixesCaseSensitive) {
	if (!issuePrefixes) return nomatchRegex;
	const flags = issuePrefixesCaseSensitive ? "gy" : "giy";
	const repositoryChar = "[\\w-\\.\\/]";
	return new RegExp(`.*?(?<!${repositoryChar})(?:(${repositoryChar}+)(?!${repositoryChar}))?(${joinOr(issuePrefixes)})((?=[\\w-]*\\d)[\\w-]+)(?=\\s|$|[,;.)\\]])`, flags);
}
function getReferencesRegex(referenceActions, separator = "") {
	if (!referenceActions) return /()(.+)/gi;
	const joinedKeywords = joinOr(referenceActions);
	const nextKeyword = `(?<!\\w)(?:${joinedKeywords})(?!\\w)`;
	return new RegExp(`(?<!\\w)(${joinedKeywords})${separator}(?:\\s+(.*?))(?=${nextKeyword}|$)`, "gi");
}
function getFooterTokenRegex(issuePrefixes) {
	const issuePrefixSeparator = issuePrefixes ? `|\\s+(?:${joinOr(issuePrefixes)})` : "";
	return new RegExp(`^(?:BREAKING CHANGE|[\\w-]+)(?::\\s+${issuePrefixSeparator}).+`, "i");
}
/**
* Make the regexes used to parse a commit.
* @param options
* @returns Regexes.
*/
function getParserRegexes(options = {}) {
	return {
		notes: getNotesRegex(options.noteKeywords, options.notesPattern),
		referenceParts: getReferencePartsRegex(options.issuePrefixes, options.issuePrefixesCaseSensitive),
		references: getReferencesRegex(options.referenceActions),
		footerReferences: getReferencesRegex(options.referenceActions, ":?"),
		footerToken: getFooterTokenRegex(options.issuePrefixes),
		mentions: /@([\w-]+)/g,
		url: /\b(?:https?):\/\/(?:www\.)?([-a-zA-Z0-9@:%_+.~#?&//=])+\b/
	};
}
// node_modules/conventional-commits-parser/dist/utils.js
var SCISSOR = "------------------------ >8 ------------------------";
/**
* Remove leading and trailing newlines.
* @param input
* @returns String without leading and trailing newlines.
*/
function trimNewLines(input) {
	const matches = input.match(/[^\r\n]/);
	if (typeof matches?.index !== "number") return "";
	const firstIndex = matches.index;
	let lastIndex = input.length - 1;
	while (input[lastIndex] === "\r" || input[lastIndex] === "\n") lastIndex--;
	return input.substring(firstIndex, lastIndex + 1);
}
/**
* Append a newline to a string.
* @param src
* @param line
* @returns String with appended newline.
*/
function appendLine(src, line) {
	return src ? `${src}\n${line || ""}` : line || "";
}
/**
* Creates a function that filters out comments lines.
* @param char
* @returns Comment filter function.
*/
function getCommentFilter(char) {
	return char ? (line) => !line.startsWith(char) : () => true;
}
/**
* Select lines before the scissor.
* @param lines
* @param commentChar
* @returns Lines before the scissor.
*/
function truncateToScissor(lines, commentChar) {
	const scissorIndex = lines.indexOf(`${commentChar} ${SCISSOR}`);
	if (scissorIndex === -1) return lines;
	return lines.slice(0, scissorIndex);
}
/**
* Filter out GPG sign lines.
* @param line
* @returns True if the line is not a GPG sign line.
*/
function gpgFilter(line) {
	return !line.match(/^\s*gpg:/);
}
/**
* Assign matched correspondence to the target object.
* @param target - The target object to assign values to.
* @param matches - The RegExp match array containing the matched groups.
* @param correspondence - An array of keys that correspond to the matched groups.
* @returns The target object with assigned values.
*/
function assignMatchedCorrespondence(target, matches, correspondence) {
	const { groups } = matches;
	for (let i = 0, len = correspondence.length, key; i < len; i++) {
		key = correspondence[i];
		target[key] = (groups ? groups[key] : matches[i + 1]) || null;
	}
	return target;
}
// node_modules/conventional-commits-parser/dist/options.js
var defaultOptions = {
	noteKeywords: ["BREAKING CHANGE", "BREAKING-CHANGE"],
	issuePrefixes: ["#"],
	referenceActions: [
		"close",
		"closes",
		"closed",
		"fix",
		"fixes",
		"fixed",
		"resolve",
		"resolves",
		"resolved"
	],
	headerPattern: /^(\w*)(?:\(([\w$@.\-*/ ]*)\))?: (.*)$/,
	headerCorrespondence: [
		"type",
		"scope",
		"subject"
	],
	revertPattern: /^Revert\s"([\s\S]*)"\s*This reverts commit (\w*)\.?/,
	revertCorrespondence: ["header", "hash"],
	fieldPattern: /^-(?=.*\w)(.*?)-$/
};
// node_modules/conventional-commits-parser/dist/CommitParser.js
/**
* Helper to create commit object.
* @param initialData - Initial commit data.
* @returns Commit object with empty data.
*/
function createCommitObject(initialData = {}) {
	return {
		merge: null,
		revert: null,
		header: null,
		body: null,
		footer: null,
		notes: [],
		mentions: [],
		references: [],
		...initialData
	};
}
/**
* Commit message parser.
*/
var CommitParser = class {
	options;
	regexes;
	lines = [];
	lineIndex = 0;
	commit = createCommitObject();
	constructor(options = {}) {
		this.options = {
			...defaultOptions,
			...options
		};
		this.regexes = getParserRegexes(this.options);
	}
	currentLine() {
		return this.lines[this.lineIndex];
	}
	nextLine() {
		return this.lines[this.lineIndex++];
	}
	isLineAvailable() {
		return this.lineIndex < this.lines.length;
	}
	parseReference(input, action) {
		const { regexes } = this;
		if (regexes.url.test(input)) return null;
		const matches = regexes.referenceParts.exec(input);
		if (!matches) return null;
		let [raw, repository = null, prefix, issue] = matches;
		let owner = null;
		if (repository) {
			const slashIndex = repository.indexOf("/");
			if (slashIndex !== -1) {
				owner = repository.slice(0, slashIndex);
				repository = repository.slice(slashIndex + 1);
			}
		}
		return {
			raw,
			action,
			owner,
			repository,
			prefix,
			issue
		};
	}
	parseReferences(input, isFooterToken = false) {
		const { regexes } = this;
		const regex = isFooterToken ? regexes.footerReferences : regexes.references;
		const sentences = [];
		let lastIndex = 0;
		let matches;
		while (true) {
			matches = regex.exec(input);
			if (!matches) break;
			sentences.push([null, input.slice(lastIndex, matches.index)], [matches[1] || null, matches[2] || ""]);
			lastIndex = regex.lastIndex;
		}
		sentences.push([null, input.slice(lastIndex)]);
		const references = [];
		let reference;
		for (const [action, sentence] of sentences) while (true) {
			reference = this.parseReference(sentence, action);
			if (!reference) break;
			references.push(reference);
		}
		return references;
	}
	skipEmptyLines() {
		let line = this.currentLine();
		while (line !== void 0 && !line.trim()) {
			this.nextLine();
			line = this.currentLine();
		}
	}
	parseMerge() {
		const { commit, options } = this;
		const correspondence = options.mergeCorrespondence || [];
		const merge = this.currentLine();
		const matches = merge && options.mergePattern ? merge.match(options.mergePattern) : null;
		if (matches) {
			this.nextLine();
			commit.merge = matches[0] || null;
			assignMatchedCorrespondence(commit, matches, correspondence);
			return true;
		}
		return false;
	}
	parseHeader(isMergeCommit) {
		if (isMergeCommit) this.skipEmptyLines();
		const { commit, options } = this;
		const correspondence = options.headerCorrespondence || [];
		const header = commit.header ?? this.nextLine();
		let matches = null;
		if (header) {
			if (options.breakingHeaderPattern) matches = header.match(options.breakingHeaderPattern);
			if (!matches && options.headerPattern) matches = header.match(options.headerPattern);
		}
		if (header) commit.header = header;
		if (matches) assignMatchedCorrespondence(commit, matches, correspondence);
	}
	parseMeta() {
		const { options, commit } = this;
		if (!options.fieldPattern || !this.isLineAvailable()) return false;
		let matches;
		let field = null;
		let parsed = false;
		while (this.isLineAvailable()) {
			matches = this.currentLine().match(options.fieldPattern);
			if (matches) {
				field = matches[1] || null;
				this.nextLine();
				continue;
			}
			if (field) {
				parsed = true;
				commit[field] = appendLine(commit[field], this.currentLine());
				this.nextLine();
			} else break;
		}
		return parsed;
	}
	parseNotes() {
		const { regexes, commit } = this;
		if (!this.isLineAvailable()) return false;
		const matches = this.currentLine().match(regexes.notes);
		let isFooterToken;
		if (matches) {
			const note = {
				title: matches[1],
				text: matches[2]
			};
			commit.notes.push(note);
			commit.footer = appendLine(commit.footer, this.currentLine());
			this.nextLine();
			while (this.isLineAvailable()) {
				if (this.parseMeta() || !this.isLineAvailable()) return true;
				if (this.parseNotes()) return true;
				isFooterToken = regexes.footerToken.test(this.currentLine());
				commit.references.push(...this.parseReferences(this.currentLine(), isFooterToken));
				if (!isFooterToken) note.text = appendLine(note.text, this.currentLine());
				commit.footer = appendLine(commit.footer, this.currentLine());
				this.nextLine();
				if (isFooterToken) break;
			}
			return true;
		}
		return false;
	}
	parseBodyAndFooter(isBody) {
		const { commit, regexes } = this;
		if (!this.isLineAvailable()) return isBody;
		const isFooterToken = regexes.footerToken.test(this.currentLine());
		const isStillBody = !isFooterToken && isBody;
		commit.references.push(...this.parseReferences(this.currentLine(), isFooterToken));
		if (isStillBody) commit.body = appendLine(commit.body, this.currentLine());
		else commit.footer = appendLine(commit.footer, this.currentLine());
		this.nextLine();
		return isStillBody;
	}
	parseBreakingHeader() {
		const { commit, options } = this;
		if (!options.breakingHeaderPattern || commit.notes.length || !commit.header) return;
		const matches = commit.header.match(options.breakingHeaderPattern);
		if (matches) commit.notes.push({
			title: "BREAKING CHANGE",
			text: matches[3]
		});
	}
	parseMentions(input) {
		const { commit, regexes } = this;
		let matches;
		for (;;) {
			matches = regexes.mentions.exec(input);
			if (!matches) break;
			commit.mentions.push(matches[1]);
		}
	}
	parseRevert(input) {
		const { commit, options } = this;
		const correspondence = options.revertCorrespondence || [];
		const matches = options.revertPattern ? input.match(options.revertPattern) : null;
		if (matches) commit.revert = assignMatchedCorrespondence({}, matches, correspondence);
	}
	cleanupCommit() {
		const { commit } = this;
		commit.body &&= trimNewLines(commit.body);
		commit.footer &&= trimNewLines(commit.footer);
		commit.notes.forEach((note) => {
			note.text = trimNewLines(note.text);
		});
		const referencesSet = /* @__PURE__ */ new Set();
		commit.references = commit.references.filter(({ action, owner, repository, prefix, issue }) => {
			const uid = `${action || ""} ${owner || ""}/${repository || ""}${prefix}${issue}`.toLowerCase();
			const ok = !referencesSet.has(uid);
			if (ok) referencesSet.add(uid);
			return ok;
		});
	}
	/**
	* Parse commit message string into an object.
	* @param input - Commit message string.
	* @returns Commit object.
	*/
	parse(input) {
		if (!input.trim()) throw new TypeError("Expected a raw commit");
		const { commentChar } = this.options;
		const commentFilter = getCommentFilter(commentChar);
		const rawLines = trimNewLines(input).split(/\r?\n/);
		const lines = commentChar ? truncateToScissor(rawLines, commentChar).filter((line) => commentFilter(line) && gpgFilter(line)) : rawLines.filter((line) => gpgFilter(line));
		const commit = createCommitObject();
		this.lines = lines;
		this.lineIndex = 0;
		this.commit = commit;
		const isMergeCommit = this.parseMerge();
		this.parseHeader(isMergeCommit);
		if (commit.header) commit.references = this.parseReferences(commit.header);
		let isBody = true;
		while (this.isLineAvailable()) {
			this.parseMeta();
			if (this.parseNotes()) {
				isBody = false;
				continue;
			}
			if (!this.parseBodyAndFooter(isBody)) isBody = false;
		}
		this.parseBreakingHeader();
		this.parseMentions(input);
		this.parseRevert(input);
		this.cleanupCommit();
		return commit;
	}
};
// packages/core/src/change.ts
var splitCommitMessage = (message = "") => {
	const [title = "", ...body] = message.replaceAll("\r\n", "\n").split("\n");
	return {
		title,
		body: body.join("\n").replace(/^\n+/, "").trimEnd()
	};
};
var changeTitle = (change) => change.type === "pull-request" ? change.pullRequest.title : splitCommitMessage(change.commit.message).title || change.commit.oid;
var changeDate = (change) => change.type === "pull-request" ? change.pullRequest.mergedAt : change.commit.committedAt;
var changeForCategory = (change) => change.type === "pull-request" ? change.pullRequest : { title: change.commit.message };
/** Uses adapter-provided authors when available, falling back to commit trailers. */
var commitAuthors = (commit) => {
	if (commit.authors) return commit.authors.filter((author) => author != null);
	const authors = commit.author ? [commit.author] : [];
	const coauthorPattern = new RegExp(["^Co-authored-by:", String.raw`\s*(.+?)\s*<([^>]+)>\s*$`].join(""), "gim");
	for (const match of (commit.message ?? "").matchAll(coauthorPattern)) {
		const [, name, email] = match;
		if (!authors.some((author) => email && author.email?.toLowerCase() === email.toLowerCase() || name && author.name === name)) authors.push({
			name,
			email
		});
	}
	return authors;
};
/** Returns the strongest available stable identity: login, then email, then name. */
var commitAuthorKey = (author) => {
	if (author?.login) return `login:${author.login.toLowerCase()}`;
	if (author?.email) return `email:${author.email.toLowerCase()}`;
	if (author?.name) return `name:${author.name}`;
};
// packages/core/node_modules/minimatch/dist/esm/index.min.js
var e = (e, t, n) => {
	let r, i, a, o, s, c = n.indexOf(e), l = n.indexOf(t, c + 1), u = c;
	if (c >= 0 && l > 0) {
		if (e === t) return [c, l];
		for (r = [], a = n.length; u >= 0 && !s;) {
			if (u === c) r.push(u), c = n.indexOf(e, u + 1);
			else if (r.length === 1) {
				let e = r.pop();
				e !== void 0 && (s = [e, l]);
			} else (i = r.pop()) !== void 0 && i < a && (a = i, o = l), l = n.indexOf(t, u + 1);
			u = c < l && c >= 0 ? c : l;
		}
		r.length && o !== void 0 && (s = [a, o]);
	}
	return s;
};
var t = `\0SLASH` + Math.random().toFixed(16) + ``;
var n = `\0OPEN` + Math.random().toFixed(16) + ``;
var r = `\0CLOSE` + Math.random().toFixed(16) + ``;
var i = `\0COMMA` + Math.random().toFixed(16) + ``;
var a = `\0PERIOD` + Math.random().toFixed(16) + ``;
var o = `\0RCLOS` + Math.random().toFixed(16) + ``;
var s = new RegExp(t, `g`);
var c = new RegExp(n, `g`);
var l = new RegExp(r, `g`);
var u = new RegExp(i, `g`);
var d = new RegExp(a, `g`);
var f = new RegExp(o, `g`);
var p = /\\\\/g;
var m = /\\{/g;
var h = /\\}/g;
var g = /\\,/g;
var _ = /\\\./g;
function v(e) {
	return isNaN(e) ? e.charCodeAt(0) : parseInt(e, 10);
}
function y(e) {
	return e.indexOf(`\0`) === -1 ? e : e.replace(s, `\\`).replace(c, `{`).replace(l, `}`).replace(f, `}`).replace(u, `,`).replace(d, `.`);
}
function b(e, t) {
	for (let n = 0; n < t.length; n++) e.push(t[n]);
}
function x(e, t) {
	return t.escaped || t.rewrote ? y(e).length : e.length;
}
function ee(t, n, r) {
	if (r.remaining < 0) return;
	let i = e(`{`, `}`, n), a = i !== void 0 && n.indexOf(`{`) < i[0];
	if (r.remaining -= i && !a ? i[1] + 1 : t.length, !(!i || r.remaining < 0)) return {
		end: i[1],
		pre: t.slice(0, i[0]),
		body: t.slice(i[0] + 1, i[1]),
		post: t.slice(i[1] + 1),
		unmatched: a
	};
}
function te(e, t) {
	t.remaining -= e.length;
	let n = [];
	for (let t = 0; t < e.length; t++) {
		let r = e.charCodeAt(t);
		r === 123 ? n.push(t) : r === 125 && n.length && n.pop();
	}
	let r = ``, i = 0;
	for (let t = 0; t < n.length; t++) {
		let a = n[t];
		r += e.slice(i, a) + `\0`, i = a + 1;
	}
	return r + e.slice(i);
}
function ne(e, t) {
	if (t.remaining -= e.length, t.remaining < 0) return !1;
	let n = !1;
	for (let t = e.length - 1; t >= 0; t--) {
		let r = e.charCodeAt(t);
		if (r === 125) n = !0;
		else if (r === 10 || r === 13 || r === 8232 || r === 8233) n = !1;
		else if (r === 44 && n && e.charCodeAt(t + 1) !== 44) return !0;
	}
	return !1;
}
var re = /^[-+]?\d+\.\.[-+]?\d+(?:\.\.[-+]?\d+)?$/;
var ie = /^[a-zA-Z]\.\.[a-zA-Z](?:\.\.[-+]?\d+)?$/;
function ae(e, t, n) {
	if (e.indexOf(`..`) === -1 || (n.remaining -= e.length, n.remaining < 0)) return `none`;
	let r = [], i = !1;
	for (let n = 0; n < e.length; n++) {
		let a = e.charCodeAt(n);
		if (a === 123) {
			let t = r[r.length - 1];
			t && (t.hasChild = !0), r.push({
				start: n,
				dollar: n > 0 && e.charCodeAt(n - 1) === 36,
				hasChild: !1,
				hasSeqDots: !1,
				hasValid: !1
			});
		} else if (a === 125) {
			let a = r.pop();
			/* c8 ignore start */
			if (!a) continue;
			/* c8 ignore stop */
			let o = r.length + 1, s = !1;
			if (!a.dollar) {
				if (a.hasChild) s = !a.hasSeqDots && a.hasValid;
				else if (a.hasSeqDots && o <= t) {
					let t = e.slice(a.start + 1, n);
					s = re.test(t) || ie.test(t);
				}
			}
			if (s) {
				let e = r[r.length - 1];
				e ? e.hasValid = !0 : i = !0;
			}
		} else if (a === 46 && e.charCodeAt(n + 1) === 46) {
			let t = r[r.length - 1];
			if (t) e.charCodeAt(n + 2) !== 125 && !e.startsWith(o, n + 2) && (t.hasSeqDots = !0);
			else if (n + 2 < e.length && !e.startsWith(o, n + 2)) return `topLevelSeq`;
		}
	}
	return i ? `nestedSeq` : `none`;
}
function oe(e, t) {
	let n = Math.min(e.length, t.remaining + 1), r = 0, i = !1;
	for (let a = 0; a < n; a++) {
		let n = e.charCodeAt(a);
		if (n === 123) r++;
		else if (n === 125) {
			if (r > 0) r--;
			else if (i) return t.remaining -= a + 1, a;
		} else r === 0 && (n === 44 || n === 46 && e.charCodeAt(a + 1) === 46 && e.charCodeAt(a + 2) !== 125 && !e.startsWith(o, a + 2)) && (i = !0);
	}
	return t.remaining -= e.length, -1;
}
function se(e, t) {
	let n = [], r = ``;
	for (;;) {
		let i = ee(e, e, t);
		if (t.remaining < 0) return;
		if (!i) {
			let t = e.split(`,`);
			return t[0] = r + t[0], b(n, t), n;
		}
		let { pre: a, body: o, post: s } = i, c = a.split(`,`);
		if (c[0] = r + c[0], c[c.length - 1] += `{` + o + `}`, !s.length) return b(n, c), n;
		r = c.pop(), b(n, c), e = s;
	}
}
function S(e, t) {
	return e === void 0 || isNaN(e) ? t : e;
}
function ce(e, o = {}) {
	var s;
	if (!e) return [];
	let c = S(o.max, 1e5), l = S(o.maxLength, 4e6), u = S(o.maxDepth, 1e3), d = S(o.maxRewrites, 1e3), f = S(o.maxSteps, 2e7);
	e.slice(0, 2) === `{}` && (e = `\\{\\}` + e.slice(2));
	let v = (s = e).indexOf(`\\`) === -1 ? s : s.replace(p, t).replace(m, n).replace(h, r).replace(g, i).replace(_, a), b = {
		remaining: f,
		rewrote: !1,
		escaped: v !== e
	}, x = E(v, c, l, u, 0, d, b, !0);
	return v === e && !b.rewrote ? x : x.map(y);
}
function le(e) {
	return `{` + e + `}`;
}
function C(e) {
	return /^-?0\d/.test(e);
}
function ue(e, t) {
	return e <= t;
}
function w(e, t) {
	return e >= t;
}
function T(e, t, n, r, i, a, o, s, c = []) {
	let l = [], u = 0, d, f = s.escaped || s.rewrote, p = x(n, s), m = [], h = [];
	e: for (let s = 0; s < e.length; s++) {
		let g = e[s] + n, _ = f ? (t[s] ?? e[s].length) + p : g.length, v = r, b = m;
		o && !g && (v = d ||= r.filter((e) => e), b = h);
		for (let e = 0; e < v.length; e++) {
			if (l.length >= i) break e;
			let t = v[e], n = _ + (f ? b[e] ??= y(t).length : t.length);
			if (u + n > a) break e;
			l.push(g + t), f && c.push(n), u += n;
		}
	}
	return s.remaining -= l.length, l;
}
function de(e, t, n, r, i) {
	let a = e.split(/\.\./), o = [];
	/* c8 ignore start */
	if (a[0] === void 0 || a[1] === void 0) return o;
	/* c8 ignore stop */
	let s = v(a[0]), c = v(a[1]), l = Math.max(a[0].length, a[1].length), u = a.length === 3 && a[2] !== void 0 ? Math.max(Math.abs(v(a[2])), 1) : 1, d = ue;
	c < s && (u *= -1, d = w);
	let f = C(a[0]) || C(a[1]), p = f ? l : 1, m = 0;
	for (let e = s; d(e, c) && o.length < n; e += u) {
		if (i.remaining -= p, i.remaining < 0) return;
		let n;
		if (t) (n = String.fromCharCode(e)) === `\\` && (n = ``);
		else if (n = String(e), f) {
			let t = l - n.length;
			if (t > 0) {
				let r = Array(t + 1).join(`0`);
				n = e < 0 ? `-` + r + n.slice(1) : r + n;
			}
		}
		if (m + n.length > r) break;
		o.push(n), m += n.length;
	}
	return o;
}
function E(e, t, n, r, i, a, s, c) {
	if (s.remaining -= 16, i > r) return [e];
	let l = [``], u = [], d = 0, f = !1, p = !0, m = e, h = !1, g = !1, _ = ``;
	for (;;) {
		let v = ee(e, m, s);
		if (!v) {
			let r = _ + e;
			return T(l, u, r, [``], t, n, f, s);
		}
		v.unmatched && (m = te(m, s));
		let y = _ + v.pre, b = () => T(l, u, y + `{` + v.body + `}` + v.post, [``], t, n, f, s);
		if (/\$$/.test(v.pre)) {
			_ = ``;
			let r = [];
			if (l = T(l, u, y + `{` + v.body + `}`, [``], t, n, f && !v.post.length, s, r), u = r, p = !1, !v.post.length) break;
			e = v.post, m = m.slice(v.end + 1);
			continue;
		}
		let S = re.test(v.body), ce = ie.test(v.body), C = S || ce, ue = v.body.indexOf(`,`) >= 0, w;
		if (!C && !ue) {
			let x = ae(v.body, r - i, s);
			if (s.remaining < 0) return b();
			if (v.post.length && x !== `topLevelSeq`) {
				if (!h && d < a) {
					if (ne(v.post, s)) {
						d++, s.rewrote = !0, e = v.pre + `{` + v.body + o + v.post, m = m.slice(0, v.end) + o + m.slice(v.end + 1), c = !0;
						continue;
					}
					if (s.remaining < 0) return b();
					h = !0;
				}
				if (!g) {
					let t = oe(v.post, s);
					if (s.remaining < 0) return b();
					if (t >= 0) {
						p = !1, _ = y + `{` + v.body + `}` + v.post.slice(0, t + 1), e = v.post.slice(t + 1), m = m.slice(v.end + 1 + t + 1);
						continue;
					}
					g = !0;
				}
			}
			if (x === `nestedSeq`) {
				let o = E(v.body, t, n, r, i + 1, a, s, !1);
				if (s.remaining < 0) return b();
				_ = ``, p = !1;
				let c = [], d = T(l, u, y, o.map(le), t, n, f && !v.post.length, s, c);
				if (s.remaining < 0) return b();
				if (l = d, u = c, !v.post.length) break;
				e = v.post, m = m.slice(v.end + 1);
				continue;
			}
			p = !1, _ = y + `{` + v.body + `}`, e = v.post, m = m.slice(v.end + 1);
			continue;
		}
		if (_ = ``, p &&= (f = c && !C, !1), C) {
			if (!(w = de(v.body, ce, t, n, s))) return b();
		} else {
			let o = se(v.body, s);
			if (!o) return b();
			if (o.length === 1 && o[0] !== void 0) {
				if (o = E(o[0], t, n, r, i + 1, a, s, !1).map(le), s.remaining < 0) return b();
				/* c8 ignore start */
				if (o.length === 1) {
					let r = [], i = T(l, u, y + o[0], [``], t, n, f && !v.post.length, s, r);
					if (s.remaining < 0) return b();
					if (l = i, u = r, !v.post.length) break;
					e = v.post, m = m.slice(v.end + 1);
					continue;
				}
			}
			let c = f && !v.post.length && !y;
			for (let e = 0; c && e < l.length; e++) l[e] && (c = !1);
			w = [];
			let d = 0;
			e: for (let e = 0; e < o.length; e++) {
				let l = E(o[e], t, n, r, i + 1, a, s, !1);
				if (s.remaining < 0) return b();
				for (let e = 0; e < l.length; e++) {
					let r = l[e];
					if (c && !r) continue;
					let i = x(r, s);
					if (w.length >= t || d + i > n) break e;
					w.push(r), d += i;
				}
			}
		}
		let D = [], O = T(l, u, y, w, t, n, f && !v.post.length, s, D);
		if (s.remaining < 0) return b();
		if (l = O, u = D, !v.post.length) break;
		e = v.post, m = m.slice(v.end + 1);
	}
	return l;
}
var D = (e, t) => e === t ? {
	t: `lit`,
	ch: String(e)
} : {
	t: `class`,
	re: RegExp(`^[${e}-${t}]$`)
};
var O = (e, t) => t.map((t) => [D(e, e), ...t]);
var k = (e, t) => {
	let n = 0;
	for (; n < e.length && e[n] === t[n];) n++;
	if (n) {
		let r = Array.from(e.slice(0, n), (e) => D(+e, +e));
		return k(e.slice(n), t.slice(n)).map((e) => [...r, ...e]);
	}
	if (!e) return [[]];
	let r = +e[0], i = +t[0], a = e.slice(1), o = t.slice(1), s = `0`.repeat(a.length), c = `9`.repeat(a.length), l = [];
	a !== s && l.push(...O(r++, k(a, c)));
	let u = o === c ? [] : O(i--, k(s, o));
	return r <= i && l.push([D(r, i), ...Array.from(a, () => D(0, 9))]), l.push(...u), l;
};
var et = (e, t, n) => {
	if (n) return k(String(e).padStart(n, `0`), String(t).padStart(n, `0`));
	let r = [];
	for (let n = String(e).length; n <= String(t).length; n++) {
		let i = Math.max(e, n === 1 ? 0 : 10 ** (n - 1)), a = Math.min(t, 10 ** n - 1);
		r.push(...k(String(i), String(a)));
	}
	return r;
};
var tt = (e, t) => {
	let n = Number(e), r = Number(t);
	if (!Number.isSafeInteger(n) || !Number.isSafeInteger(r)) return;
	n > r && ([n, r] = [r, n]);
	let i = /^-?0\d/.test(e) || /^-?0\d/.test(t) ? Math.max(e.length, t.length) : 0, a = [];
	if (n < 0) {
		let e = et(Math.max(-r, 1), -n, i && i - 1);
		a.push(...e.map((e) => [{
			t: `lit`,
			ch: `-`
		}, ...e]));
	}
	return r >= 0 && a.push(...et(Math.max(n, 0), r, i)), a;
};
var nt = {
	"[:alnum:]": [`\\p{L}\\p{Nl}\\p{Nd}`],
	"[:alpha:]": [`\\p{L}\\p{Nl}`],
	"[:ascii:]": [`\\x00-\\x7f`],
	"[:blank:]": [`\\p{Zs}\\t`],
	"[:cntrl:]": [`\\p{Cc}`],
	"[:digit:]": [`\\p{Nd}`],
	"[:graph:]": [`\\p{Z}\\p{C}`, !0],
	"[:lower:]": [`\\p{Ll}`],
	"[:print:]": [`\\p{C}`, !0],
	"[:punct:]": [`\\p{P}\\p{S}`],
	"[:space:]": [`\\p{Z}\\t\\r\\n\\v\\f`],
	"[:upper:]": [`\\p{Lu}`],
	"[:word:]": [`\\p{L}\\p{Nl}\\p{Nd}\\p{Pc}`],
	"[:xdigit:]": [`A-Fa-f0-9`]
};
var A = (e) => e.replace(/[[\]\\^-]/g, `\\$&`);
var rt = /$./;
var it = (e, t, n = !1, r) => {
	let i = (e) => {
		let t = r ? e.normalize(r) : e;
		return [...t].length === 1 ? t : e;
	}, a = t;
	if (e.charAt(a) !== `[`) throw Error(`not in a brace expression`);
	let o = [], s = [], c = a + 1, l = !1, u = !1, d = !1, f = a, p = ``;
	e: for (; c < e.length;) {
		let t = String.fromCodePoint(e.codePointAt(c));
		if ((t === `!` || t === `^`) && c === a + 1) {
			d = !0, c++;
			continue;
		}
		if (t === `]` && l && !u) {
			f = c + 1;
			break;
		}
		if (l = !0, t === `\\` && !u) {
			u = !0, c++;
			continue;
		}
		if (t === `[` && !u) {
			for (let [t, [n, r]] of Object.entries(nt)) if (e.startsWith(t, c)) {
				if (p) return [rt, e.length - a];
				c += t.length, r ? s.push(n) : o.push(n);
				continue e;
			}
		}
		u = !1;
		let n = i(t);
		p ? (n.codePointAt(0) > p.codePointAt(0) ? o.push(A(p) + `-` + A(n)) : n === p && o.push(A(n)), p = ``, c += t.length) : e.startsWith(`-]`, c + t.length) ? (o.push(A(n + `-`)), c += t.length + 1) : e.startsWith(`-`, c + t.length) ? (p = n, c += t.length + 1) : (o.push(A(n)), c += t.length);
	}
	if (f < c) return [rt, 0];
	if (!o.length && !s.length) return [rt, e.length - a];
	let m = `[` + (d ? `^` : ``) + o.join(``) + `]`, h = `[` + (d ? `` : `^`) + s.join(``) + `]`, g = `^` + (o.length && s.length ? `(` + m + `|` + h + `)` : o.length ? m : h);
	return [new RegExp(g, n ? `iu` : `u`), f - a];
};
var at = {
	t: `match`,
	id: 0
};
var j = (e) => ({
	t: `lit`,
	ch: e
});
var ot = (e) => e.replace(/[\\^$.*+?()[\]{}|/]/g, `\\$&`);
var st = (e) => RegExp(`^${ot(e)}$`, `iu`);
var M = /* @__PURE__ */ new Map();
var ct = (e) => {
	let t = M.get(e);
	return t || (t = st(e), M.size >= 1e3 && M.clear(), M.set(e, t)), t;
};
var lt = (e, t) => {
	if (t === e.ch) return !0;
	if (!e.re) return !1;
	let n = t.charCodeAt(0);
	if (n >= 128) return e.re.test(t);
	let r = e.ascii ??= /* @__PURE__ */ new Uint8Array(128);
	return r[n] ||= e.re.test(t) ? 1 : 2, r[n] === 1;
};
var ut = (e, t, n, r, i) => {
	let a = [];
	for (let o = 0; o < e.length;) {
		let s = String.fromCodePoint(e.codePointAt(o));
		if (i) {
			let t = s === `\\` && e.startsWith(i, o + 1) ? 1 : 0;
			if (t || s === i) {
				let n = o + t + i.length, r = e.indexOf(i, n), s = /^(-?\d+)\.\.(-?\d+)$/.exec(e.slice(n, r)), c = r !== -1 && s && tt(s[1], s[2]);
				if (c) {
					a.push({
						t: `ext`,
						type: `@`,
						alts: c
					}), o = r + i.length;
					continue;
				}
			}
		}
		if (s === `\\`) {
			let t = e.codePointAt(o + 1), n = t === void 0 ? s : String.fromCodePoint(t);
			a.push(j(n)), o += 1 + n.length;
		} else {
			if (s === `[`) {
				let [n, i] = it(e, o, t, r);
				if (i) {
					a.push({
						t: `class`,
						re: n
					}), o += i;
					continue;
				}
			}
			!n && `!?+*@`.includes(s) && e[o + 1] === `(` ? (a.push({
				t: `open`,
				type: s
			}), o += 2) : (a.push(!n && s === `|` ? { t: `bar` } : !n && s === `)` ? { t: `close` } : s === `*` ? { t: `star` } : s === `?` ? { t: `any` } : j(s)), o += s.length);
		}
	}
	return a;
};
var dt = (e) => {
	let t = /* @__PURE__ */ new Map(), n = [];
	return e.forEach((e, r) => {
		e.t === `open` ? n.push(r) : e.t === `close` && n.length && t.set(n.pop(), r);
	}), t;
};
var en = (e, t, n, r, i) => {
	let a = [], o = [a];
	for (let s = n; s < r; s++) {
		let n = e[s], r = t.get(s);
		if (n.t === `open` && r !== void 0) {
			let i = en(e, t, s + 1, r, !1);
			a.push({
				t: `ext`,
				type: n.type,
				alts: i
			}), s = r;
		} else n.t === `bar` && !i ? o.push(a = []) : n.t === `open` ? a.push(j(n.type), j(`(`)) : n.t === `bar` ? a.push(j(`|`)) : n.t === `close` ? a.push(j(`)`)) : a.push(n);
	}
	return o;
};
var tn = (e, t) => {
	let n = [], r = ``, i = () => {
		for (let e of r.normalize(t)) n.push(j(e));
		r = ``;
	};
	for (let a of e) a.t === `lit` ? r += a.ch : (i(), n.push(a.t === `ext` ? {
		...a,
		alts: a.alts.map((e) => tn(e, t))
	} : a));
	return i(), n;
};
var nn = (e, t) => {
	let n = 1, r = (e) => ({
		t: `split`,
		id: n++,
		out: e
	}), i = (e, t) => e.reduceRight((e, t) => a(t, e), t), a = (e, a) => {
		switch (e.t) {
			case `lit`:
				let r = t ? ct(e.ch) : void 0;
				return {
					t: `lit`,
					id: n++,
					ch: e.ch,
					re: r,
					next: a
				};
			case `any`:
			case `star`: return {
				t: e.t,
				id: n++,
				next: a
			};
			case `class`: return {
				t: `class`,
				id: n++,
				re: e.re,
				next: a
			};
		}
		let o = (t) => e.alts.map((e) => i(e, t));
		switch (e.type) {
			case `@`: return r(o(a));
			case `?`: return r([a, ...o(a)]);
			case `!`: return {
				t: `neg`,
				id: n++,
				sub: r(o(at)),
				next: a
			};
		}
		let s = r([]), c = r(o(s));
		return s.out.push(a, c), e.type === `*` ? s : c;
	};
	return [i(e, at), n];
};
var rn = (e) => {
	let t = [], n = /* @__PURE__ */ new Set(), r = (e) => e.t === `match` ? `match` : String(e.id), i = (e, a) => {
		if (e.t === `match` || n.has(e)) return;
		n.add(e);
		let o = (n) => t.push(`${a}${e.id}: ${n}`);
		switch (e.t) {
			case `split`:
				o(`split -> ${e.out.map(r).join(`, `)}`);
				for (let t of e.out) i(t, a);
				return;
			case `neg`: return o(`!(${r(e.sub)}) -> ${r(e.next)}`), i(e.sub, a + `  `), i(e.next, a);
			case `lit`:
				o(`${JSON.stringify(e.ch)} -> ${r(e.next)}`);
				break;
			case `class`:
				o(`${e.re} -> ${r(e.next)}`);
				break;
			default: o(`${e.t === `any` ? `?` : `*`} -> ${r(e.next)}`);
		}
		i(e.next, a);
	};
	return i(e, ``), [`start -> ${r(e)}`, ...t].join(`
`);
};
var an = class {
	gen;
	threads = [];
	match = !1;
	runs = [];
	byNeg = /* @__PURE__ */ new Map();
	ids = [];
	constructor(e) {
		this.gen = e;
	}
	get dead() {
		return !this.threads.length && !this.match && !this.runs.length;
	}
};
var on = 0;
var sn = 0;
var N = (e = 1) => {
	if ((on += e) > sn) throw RangeError(`pattern is too complex to match`);
};
var cn = (e, t) => {
	if (N(), e.ids.length !== t.ids.length || e.runs.length !== t.runs.length) return !1;
	for (let n = 0; n < e.ids.length; n++) if (N(), e.ids[n] !== t.ids[n]) return !1;
	return e.runs.every((e) => t.byNeg.get(e.neg)?.some((t) => cn(t.state, e.state)));
};
var ln = (e) => ({
	has: new Float64Array(e),
	seen: new Float64Array(e),
	gen: 0
});
var un = class {
	dots;
	dotStart;
	#e;
	constructor(e, t, n) {
		this.dots = e, this.dotStart = t, this.#e = n;
	}
	state() {
		return new an(++this.#e.gen);
	}
	done(e) {
		return N(e.threads.length + 1), e.ids = e.threads.map((e) => e.id).sort((e, t) => e - t), e.match && e.ids.unshift(at.id), e;
	}
	#t(e, t) {
		let { seen: n } = this.#e;
		return n[t.id] !== e.gen && (n[t.id] = e.gen, !0);
	}
	#n(e, t) {
		let { has: n } = this.#e;
		return n[t.id] !== e.gen && (n[t.id] = e.gen, e.threads.push(t), !0);
	}
	restricted(e, t) {
		return t && (this.dots || this.dotStart && e === 0);
	}
	add(e, t, n, r) {
		switch (N(), t.t) {
			case `split`:
				if (!this.#t(e, t)) return;
				for (let i of t.out) this.add(e, i, n, r);
				return;
			case `neg`:
				if (!this.#t(e, t)) return;
				let i = this.state();
				return this.add(i, t.sub, n, !1), this.done(i), this.addRun(e, {
					t: `run`,
					neg: t,
					state: i
				}, n, r);
			case `star`:
				if (this.restricted(n, r)) return;
				this.#n(e, t) && this.add(e, t.next, n, r);
				return;
			case `match`:
				e.match = !0;
				return;
			default: this.#n(e, t);
		}
	}
	addRun(e, t, n, r) {
		let i = e.byNeg.get(t.neg);
		if (!i) e.byNeg.set(t.neg, [t]);
		else {
			for (let e of i) if (cn(e.state, t.state)) return;
			i.push(t);
		}
		e.runs.push(t), t.state.match || this.add(e, t.neg.next, n, r);
	}
	step(e, t, n, r) {
		let i = this.state();
		for (let a of e.threads) switch (a.t) {
			case `lit`:
				lt(a, t) && this.add(i, a.next, n + 1, r);
				break;
			case `any`:
				this.restricted(n, r) || this.add(i, a.next, n + 1, r);
				break;
			case `class`:
				!this.restricted(n, r) && a.re.test(t) && this.add(i, a.next, n + 1, r);
				break;
			case `star`: this.restricted(n, r) || this.add(i, a, n + 1, r);
		}
		if (!this.restricted(n, r)) for (let a of e.runs) {
			if (a.state.dead) {
				this.addRun(i, a, n + 1, r);
				continue;
			}
			let e = this.step(a.state, t, n, !1);
			this.addRun(i, {
				t: `run`,
				neg: a.neg,
				state: e
			}, n + 1, r);
		}
		return this.done(i);
	}
};
var dn = (e) => {
	N(e.ids.length + 1);
	let t = e.ids.join();
	return e.runs.length ? `${t}|${e.runs.map((e) => `${e.neg.id}(${dn(e.state)})`).sort().join(`|`)}` : t;
};
var er = class {
	#e;
	#t = /* @__PURE__ */ new Map();
	#n = 0;
	#r;
	#i;
	#a;
	#o;
	constructor(e, t) {
		this.#e = e, this.#a = new un(!1, !1, t), this.#o = new un(!1, !0, t);
	}
	#s(e) {
		return {
			state: e,
			match: e.match,
			dead: e.dead,
			next: /* @__PURE__ */ new Map()
		};
	}
	#c(e) {
		this.#n > 262144 && this.#l();
		let t = dn(e), n = this.#t.get(t);
		if (n) return n;
		let r = this.#s(e);
		return this.#t.set(t, r), this.#n += t.length + 1, r;
	}
	#l() {
		this.#t.clear(), this.#n = 0, this.#r = void 0, this.#i = void 0;
	}
	start(e) {
		if (e) {
			if (this.#i) return this.#i;
			let e = this.#o.state();
			return this.#o.add(e, this.#e, 0, !0), this.#i = this.#s(this.#o.done(e));
		}
		if (this.#r) return this.#r;
		let t = this.#a.state();
		return this.#a.add(t, this.#e, 0, !0), this.#r = this.#c(this.#a.done(t));
	}
	next(e, t) {
		let n = t.charCodeAt(0), r = n < 128 ? void 0 : e.next.get(t);
		if (r) return r;
		let i = e === this.#i ? this.#c(this.#o.step(e.state, t, 0, !0)) : this.#c(this.#a.step(e.state, t, 1, !0));
		return n < 128 ? (e.ascii || (e.ascii = Array(128), this.#n += 128), e.ascii[n] = i) : e.next.set(t, i), this.#n++, i;
	}
};
var tr = (e) => {
	let t = [];
	for (let n = e; n.t !== `match`; n = n.next) {
		if (n.t === `split` || n.t === `neg`) return;
		t.push(n);
	}
	return t;
};
var nr = (e, t, n, r) => {
	let i = e.length - 1;
	for (; i >= 0 && e[i].t !== `star`;) i--;
	let a = 0, o = n, s = -1, c = 0;
	for (; o < r;) {
		let n = e[a];
		if (n?.t === `star`) {
			if (a === i) {
				let t = r - (e.length - ++a);
				if (t < o) return !1;
				o = t, s = -1;
				continue;
			}
			s = a++, c = o;
			continue;
		}
		let l = t[o];
		if (n && (n.t === `any` || n.t === `lit` && lt(n, l) || n.t === `class` && n.re.test(l))) a++, o++;
		else {
			if (s === -1) return !1;
			a = s + 1, o = ++c;
		}
	}
	for (; e[a]?.t === `star`;) a++;
	return a === e.length;
};
var rr = (e) => {
	let t = 0, n = 0;
	for (let r of e) {
		let [e, i] = ir(r);
		t += e, n += i;
	}
	return [t, n];
};
var ir = (e) => {
	if (e.t === `star`) return [0, 1 / 0];
	if (e.t !== `ext`) return [1, 1];
	if (e.type === `!`) return [0, 1 / 0];
	let t = e.alts.map(rr), n = Math.min(...t.map((e) => e[0])), r = Math.max(...t.map((e) => e[1])), i = r === 0 ? 0 : 1 / 0;
	return e.type === `@` ? [n, r] : e.type === `?` ? [0, r] : e.type === `*` ? [0, i] : [n, i];
};
var ar = (e, t, n) => {
	for (let r = 0; r < e.length; r++) if (!lt(e[r], t[n + r])) return !1;
	return !0;
};
var or = /[/\ud800-\udfff]/;
var sr = /[\ud800-\udfff]/;
var P = (e) => sr.test(e) ? [...e] : e;
var cr = (e) => {
	if (e.includes(`/`)) throw Error(`can only match a single path portion, got: ` + e);
};
var lr = class {
	pattern;
	options;
	#e;
	#t;
	#n;
	#r;
	#i;
	#a = !1;
	#o;
	#s;
	#c = !1;
	#l = 0;
	#u = 1 / 0;
	#d = [];
	#f = [];
	#p;
	#m;
	#h = !1;
	#g;
	#_;
	constructor(e, t = {}) {
		if (e.includes(`/`)) throw Error(`can only match a single path portion, got pattern: ` + e);
		this.pattern = e, this.options = t;
		let { nocase: n = !1, noext: r = !1, normalize: i } = t;
		this.#_ = i === !0 ? `NFC` : i || void 0;
		let a = /^[?*+@]\(\)$/.test(e), o = ut(e, n, r || a, this.#_, t.rangeMark), [s] = en(o, dt(o), 0, o.length, !0);
		this.#_ && (s = tn(s, this.#_));
		let [c, l] = nn(s, n);
		if (this.#e = c, this.#t = l, s.every((e) => e.t === `lit`)) this.#i = s.map((e) => e.ch).join(``), this.#a = n;
		else {
			let e = (e) => e.t === `lit` ? n ? {
				ch: e.ch,
				re: ct(e.ch)
			} : { ch: e.ch } : void 0;
			for (let t of s) {
				let n = e(t);
				if (!n) break;
				this.#d.push(n);
			}
			for (let t = s.length - 1; t >= 0; t--) {
				let n = e(s[t]);
				if (!n) break;
				this.#f.unshift(n);
			}
			this.#h = !!(this.#d.length || this.#f.length), n || (this.#p = this.#d.map((e) => e.ch).join(``), this.#m = this.#f.map((e) => e.ch).join(``)), this.#s = tr(this.#e)?.slice(this.#d.length, -this.#f.length || void 0), this.#c = !!this.#s?.every((e) => e.t === `star` || e.t === `any`);
			let [t, r] = rr(s);
			this.#l = t, this.#u = r;
		}
	}
	test(e) {
		return this.#_ ? (cr(e), this.#v(e.normalize(this.#_))) : or.test(e) ? (cr(e), this.#v(e, [...e])) : this.#v(e, e);
	}
	testUnchecked(e) {
		return this.#v(this.#_ ? e.normalize(this.#_) : e);
	}
	#v(e, t) {
		if (this.#i !== void 0) return this.#a ? (this.#o ??= st(this.#i)).test(e) : e === this.#i;
		let n = this.#l, r = this.#u;
		if (t === void 0) {
			let i = e.length, a = i + 1 >> 1;
			if (i < n || a > r) return !1;
			(a < n || i > r) && (t = P(e));
		}
		if (t !== void 0 && (t.length < n || t.length > r)) return !1;
		let i = this.#d.length;
		if (this.#h) {
			if (this.#p !== void 0 && this.#m !== void 0) {
				if (!e.startsWith(this.#p) || !e.endsWith(this.#m)) return !1;
			} else {
				t ??= P(e);
				let n = t.length - this.#f.length;
				if (!ar(this.#d, t, 0) || !ar(this.#f, t, n)) return !1;
			}
		}
		let a = !this.options.dot && e.startsWith(`.`);
		if (this.#s) {
			if (e === `.` || e === `..` || a && !i) return !1;
			if (this.#c) return !0;
			t ??= P(e);
			let n = t.length - this.#f.length;
			return nr(this.#s, t, i, n);
		}
		if (t ??= P(e), on = 0, sn = Math.min(16 * (t.length + 1) * this.#t, 4194304), e === `.` || e === `..`) {
			this.#n ??= ln(this.#t);
			let e = this.#r ??= new un(!0, !1, this.#n), n = e.state();
			e.add(n, this.#e, 0, !0);
			let r = e.done(n);
			for (let n = 0; n < t.length; n++) r = e.step(r, t[n], n, !0);
			return r.match;
		}
		this.#n ??= ln(this.#t);
		let o = this.#g ??= new er(this.#e, this.#n), s = o.start(a), c = t === e;
		for (let n = 0; n < t.length; n++) {
			if (s.dead) return !1;
			let r = c ? e.charCodeAt(n) : t[n].charCodeAt(0);
			s = s.ascii?.[r] ?? o.next(s, t[n]);
		}
		return s.match;
	}
	toString() {
		return rn(this.#e);
	}
};
var F = (e) => {
	if (typeof e != `string`) throw TypeError(`invalid pattern`);
	if (e.length > 65536) throw TypeError(`pattern is too long`);
};
var ur = (e, { windowsPathsNoEscape: t = !1, allowWindowsEscape: n, magicalBraces: r = !1 } = {}) => {
	let i = t || n === !1, a = r ? i ? e.replace(/[?*()[\]{}]/g, `[$&]`) : e.replace(/[?*()[\]\\{}]/g, `\\$&`) : i ? e.replace(/[?*()[\]]/g, `[$&]`) : e.replace(/[?*()[\]\\]/g, `\\$&`), o = a.charAt(0);
	return o === `#` ? (i ? `[#]` : `\\#`) + a.slice(1) : o === `!` ? (i ? `@(!)` : `\\!`) + a.slice(1) : a;
};
var dr = (e, { windowsPathsNoEscape: t = !1, allowWindowsEscape: n, magicalBraces: r = !0 } = {}) => {
	let i = t || n === !1;
	return i && e.startsWith(`@(!)`) ? `!` + dr(e.slice(4), {
		windowsPathsNoEscape: i,
		magicalBraces: r
	}) : r ? i ? e.replace(/\[([^/\\])\]/gu, `$1`) : e.replace(/\\.|\[([^/\\])\]/gu, (e, t) => t ?? e).replace(/\\([^/])/g, `$1`) : i ? e.replace(/\[([^/\\{}])\]/gu, `$1`) : e.replace(/\\.|\[([^/\\{}])\]/gu, (e, t) => t ?? e).replace(/\\([^/{}])/g, `$1`);
};
var ei = 1e5;
var I = (e) => Number.isFinite(e) ? e : void 0;
var L = `allowWindowsEscape`;
var R = (e, t, n) => (F(t), !n?.nocomment && t.charAt(0) === `#` ? !1 : ui(t, n).match(e));
var z = /* @__PURE__ */ new Map();
var ti = /* @__PURE__ */ new Map();
var ni = 0;
var ri = 0;
var B = 4096;
var ii = (e, t) => {
	let n = 0;
	for (let t of e.globSet) if ((n += t.length + 1) > B) return n;
	let r = 0;
	for (let t of e.globParts) {
		for (let e of t) r += e.length + 1;
		if (r > B) return r;
	}
	return t.length + Math.max(n, r);
};
var ai = (e) => e === void 0 ? 0 : e ? 2 : 1;
var oi = new Map(Object.keys({
	nobrace: 0,
	nocomment: 0,
	nonegate: 0,
	noglobstar: 0,
	noext: 0,
	nonull: 0,
	partial: 0,
	dot: 0,
	nocase: 0,
	nocaseMagicOnly: 0,
	magicalBraces: 0,
	matchBase: 0,
	flipNegate: 0,
	preserveMultipleSlashes: 0,
	windowsNoMagicRoot: 0
}).map((e, t) => [e, 24 * 3 ** t]));
var V = (e) => JSON.stringify(ci(e), (e, t) => typeof t == `string` ? `s` + t : typeof t == `number` && !Number.isFinite(t) ? `n` + t : t);
var si = (e) => {
	let t = 0, n = !1;
	for (let r in e) {
		let i = e[r];
		switch (r) {
			case `windowsPathsNoEscape`:
				i && (n = !0);
				break;
			case L:
				i === !1 && (n = !0);
				break;
			case `platform`: {
				let n = i || H;
				if (n === H) break;
				if (n === `darwin`) t += 3;
				else if (n === `win32`) t += 6;
				else if (n === `linux`) t += 9;
				else return V(e);
				break;
			}
			case `optimizationLevel`:
				if (i === void 0) break;
				t += i >= 2 ? 1 : i >= 1 ? 0 : 2;
				break;
			case `braceExpandMax`:
				if ((I(i) ?? ei) !== ei) return V(e);
				break;
			case `maxGlobstarRecursion`:
				if ((I(i) ?? 200) !== 200) return V(e);
				break;
			case `normalize`:
				if (i !== void 0) return V(e);
				break;
			default: t += (oi.get(r) ?? 0) * ai(i);
		}
	}
	return n ? t + 12 : t;
};
var ci = (e) => {
	let t = Object.create(null);
	for (let n in e) t[n] = e[n];
	return t;
};
var li = {};
var ui = (e, t) => {
	t ||= li;
	let n = si(t), r = z.get(n)?.get(e);
	if (r) return r;
	r = ti.get(n)?.get(e) ?? new $(e, ci(t));
	let i = ii(r, e);
	if (i > B) return r;
	(ni >= 256 || ri + i > 32768) && (ti = z, z = /* @__PURE__ */ new Map(), ni = 0, ri = 0);
	let a = z.get(n);
	return a || z.set(n, a = /* @__PURE__ */ new Map()), a.set(e, r), ni++, ri += i, r;
};
var H = typeof process == `object` && process ? process.env?.__MINIMATCH_TESTING_PLATFORM__ || process.platform : `posix`;
var di = {
	win32: { sep: `\\` },
	posix: { sep: `/` }
};
var ea = H === `win32` ? di.win32.sep : di.posix.sep;
R.sep = ea;
var U = Symbol(`globstar **`);
R.GLOBSTAR = U;
var ta = (e, t) => {
	let n;
	return (r) => (n ??= ui(e, t)).match(r);
};
R.filter = ta;
var W = (e, t = {}) => {
	let n = {};
	for (let r of [e, t]) for (let e in r) {
		let t = r[e];
		e === `__proto__` ? Object.assign(n, { [e]: t }) : n[e] = t;
	}
	return n;
};
var na = (e) => {
	let t = !0;
	if (e && typeof e == `object`) for (let n in e) {
		t = !1;
		break;
	}
	if (t) return R;
	let n = R;
	return Object.assign((t, r, i = {}) => n(t, r, W(e, i)), {
		Minimatch: class extends n.Minimatch {
			constructor(t, n = {}) {
				super(t, W(e, n));
			}
			static defaults(t) {
				return n.defaults(W(e, t)).Minimatch;
			}
		},
		unescape: (t, r = {}) => n.unescape(t, W(e, r)),
		escape: (t, r = {}) => n.escape(t, W(e, r)),
		filter: (t, r = {}) => n.filter(t, W(e, r)),
		defaults: (t) => n.defaults(W(e, t)),
		braceExpand: (t, r = {}) => n.braceExpand(t, W(e, r)),
		match: (t, r, i = {}) => n.match(t, r, W(e, i)),
		sep: n.sep,
		GLOBSTAR: U
	});
};
R.defaults = na;
var G = (e, t = {}) => (F(e), t.nobrace || !/\{(?:(?!\{).)*\}/s.test(e) ? [e] : ce(t.windowsPathsNoEscape || t[L] === !1 ? e.replace(/\\/g, `\\\\`).replace(/\[([{}])\]/g, `[\\$1]`) : e.replace(/\\\\/g, `\\\\\\\\`), { max: I(t.braceExpandMax) }));
R.braceExpand = G;
var ra = /(?<![\\$])\{(-?\d+)\.\.(-?\d+)\}/g;
var ia = (e, t) => {
	let n = [];
	for (let r = 0; r < e.length; r++) {
		let i = e.charAt(r);
		if (i === `\\`) r++;
		else if (i === t) {
			if (n.some((e) => e !== `@` && e !== `?`)) return !0;
		} else e.charAt(r + 1) === `(` && `!?+*@`.includes(i) ? (n.push(i), r++) : i === `)` && n.pop();
	}
	return !1;
};
var aa = (e, t, n = {}) => {
	let r = new $(t, n);
	return e = e.filter((e) => r.match(e)), r.options.nonull && !e.length && e.push(t), e;
};
R.match = aa;
var oa = (e, t) => {
	let n = t + 1;
	(e.charAt(n) === `!` || e.charAt(n) === `^`) && n++;
	let r = !1;
	for (; n < e.length; n++) {
		let t = e.charAt(n);
		if (t === `]` && r) return n;
		r = !0, t === `\\` && n++;
	}
	return -1;
};
var sa = (e, t) => {
	if (!t && /^[?*+@]\(\)$/.test(e)) return e;
	let n = ``, r = !1;
	for (let i = 0; i < e.length; i++) {
		let a = e.charAt(i);
		if (a === `\\`) n += e.charAt(++i) || a;
		else if (a === `*` || a === `?`) return;
		else if (a === `[`) {
			let t = oa(e, i);
			if (t === -1) {
				n += a;
				continue;
			}
			let o = e.slice(i + 1, t);
			if (o.startsWith(`\\`) && (o = o.slice(1)), [...o].length !== 1 || `!^`.includes(e.charAt(i + 1))) return;
			if (o === `.`) {
				if (!n) return;
				r = !0;
			}
			n += o, i = t;
		} else if (!t && `+@!`.includes(a) && e.charAt(i + 1) === `(` && e.includes(`)`, i + 2)) return;
		else n += a;
	}
	return r && K(n) ? void 0 : n;
};
var ca = (e) => {
	let t = 0;
	for (let n = 0; n < e.length - 1; n++) {
		let r = e.charAt(n);
		r === `\\` ? n++ : `+@!?*`.includes(r) && e.charAt(n + 1) === `(` && (t++, n++);
	}
	return t;
};
var la = (e) => {
	if (ca(e) > 256) throw TypeError(`pattern has too many extglobs`);
};
var ua = (e) => {
	if (/^[?*+@]\(\)$/.test(e) || e.includes(`[:`)) return !1;
	let t = 0;
	for (let n = 0; n < e.length; n++) {
		let r = e.charAt(n);
		if (r === `\\`) {
			if (++n === e.length) return !1;
		} else if (r === `[`) {
			let t = oa(e, n);
			if (t === -1) return !1;
			n = t;
		} else if (`+@!?*`.includes(r) && e.charAt(n + 1) === `(`) t++, n++;
		else if (r === `)`) {
			if (!t--) return !1;
		} else if (r === `|` && !t) return !1;
	}
	return !t;
};
var da;
var eo;
var K = (e) => e === `.` || e === `..`;
var q = (e, t) => typeof e == `string` ? t === e : t !== `` && e.testUnchecked(t) && !K(t);
var to = (e, t, n, r, i) => q(e, t) ? n : r !== void 0 && q(e, r) ? i : -1;
var no = /^(?:\\\.(?:\\?\.)?|\.\\\.)$/;
var J = (e) => typeof e == `string` && /^[a-z]:$/i.test(e);
var Y = (e) => typeof e == `string` && /^unc$/i.test(e);
var ro = (e) => {
	if (e[0] !== `` || e[1] !== ``) return -1;
	let t = e[2] === `?` ? Y(e[3]) ? 4 : -1 : 2, n = e[t], r = e[t + 1];
	return t !== -1 && n !== void 0 && n !== `` && n !== U && r !== void 0 && r !== `` && r !== U ? t : -1;
};
var X = (e, t) => !K(e) && (t || !e.startsWith(`.`));
var Z = (e, t, n, r, i) => {
	for (let a = t; a < n;) {
		if (e.charCodeAt(a) === 46) {
			if (!r) return !0;
			let t = e.charCodeAt(a + 1) === 46 ? a + 2 : a + 1;
			if (t >= n || Q(e.charCodeAt(t), i)) return !0;
		}
		let t = io(e, a, i);
		if (t === -1) return !1;
		for (a = t + 1; a < n && Q(e.charCodeAt(a), i);) a++;
	}
	return !1;
};
var Q = (e, t) => t === `/` ? e === 47 : t === `\\` ? e === 92 : e === 47 || e === 92;
var io = (e, t, n) => {
	if (n !== `both`) return e.indexOf(n, t);
	let r = e.indexOf(`/`, t), i = e.indexOf(`\\`, t);
	return r === -1 ? i : i === -1 ? r : Math.min(r, i);
};
var ao = (e, t, n) => n === `both` ? Math.max(e.lastIndexOf(`/`, t), e.lastIndexOf(`\\`, t)) : e.lastIndexOf(n, t);
var oo = {};
var $ = class {
	options;
	set;
	pattern;
	windowsPathsNoEscape;
	nonegate;
	negate;
	comment;
	empty;
	preserveMultipleSlashes;
	partial;
	globSet;
	globParts;
	nocase;
	isWindows;
	platform;
	windowsNoMagicRoot;
	maxGlobstarRecursion;
	#e;
	#t;
	#n;
	#r;
	#i = [];
	#a = [];
	#o = [];
	#s = /* @__PURE__ */ new Map();
	#c = !1;
	#l;
	#u = /* @__PURE__ */ new WeakMap();
	constructor(e, t = {}) {
		F(e), t ||= {}, this.options = t, this.maxGlobstarRecursion = I(t.maxGlobstarRecursion) ?? 200, this.pattern = e, this.platform = t.platform || H, this.isWindows = this.platform === `win32`, this.windowsPathsNoEscape = !!t.windowsPathsNoEscape || t[L] === !1, this.windowsPathsNoEscape && (this.pattern = this.pattern.replace(/\\/g, `/`)), this.preserveMultipleSlashes = !!t.preserveMultipleSlashes, this.negate = !1, this.nonegate = !!t.nonegate, this.comment = !1, this.empty = !1, this.partial = !!t.partial, this.nocase = !!this.options.nocase, this.windowsNoMagicRoot = t.windowsNoMagicRoot === void 0 ? !!(this.isWindows && this.nocase) : t.windowsNoMagicRoot, this.globSet = [], this.globParts = [], this.set = [], this.#e = !this.preserveMultipleSlashes, this.#n = (t.optimizationLevel ?? 1) >= 2;
		let n = t.normalize;
		this.#r = n === !0 ? `NFC` : n || void 0, this.make();
		let r = this.set.map((e) => this.#f(e));
		this.#o = this.set.map((e, t) => this.#e && e.length - 1 > r[t]), this.#i = this.set.map((e, t) => {
			let n = this.#o[t] ? e.length - 1 : e.length, i = e.slice(r[t] + 1, n).filter((e) => typeof e == `string` && !!e);
			return [...new Set(i)];
		}), this.#t = this.#i.some((e) => e.length), this.#a = this.set.map((e, n) => {
			let [i, a, o] = e;
			if (this.#o[n] && e.length === 2 && i === U && a !== U) return `tail`;
			if (this.#o[n] && t.matchBase && e.length === 1 && i !== U && i !== ``) return `base`;
			if (this.#e && r[n] === -1) {
				if (e.length === 3 && i === U && o === U && a !== U && a !== `` && this.maxGlobstarRecursion > 0) return `mid`;
				if (e.length === 2 && a === U && i !== U && i !== ``) return `head`;
			}
		});
	}
	#d(e) {
		return this.#r ? e.normalize(this.#r) : e;
	}
	#f(e) {
		if (!this.isWindows) return -1;
		if (J(e[0])) return 0;
		let t = e[0] === `` && e[1] === `` && e[2] === `?`;
		if (t && J(e[3])) return 3;
		let n = ro(e);
		return n === -1 ? t ? 2 : -1 : n + 1;
	}
	hasMagic() {
		if (this.options.magicalBraces && this.set.length > 1) return !0;
		for (let e of this.set) for (let t of e) if (typeof t != `string`) return !0;
		return !1;
	}
	make() {
		let e = this.pattern, t = this.options;
		if (!t.nocomment && e.charAt(0) === `#`) {
			this.comment = !0;
			return;
		}
		if (!e) {
			this.empty = !0;
			return;
		}
		this.parseNegate(), this.globSet = [...new Set(this.#D())];
		let n = this.globSet.map((e) => this.#k(e));
		this.globParts = this.preprocess(n), this.#c = !0;
		let r = this.globParts.map((e, t, n) => {
			if (this.isWindows && this.windowsNoMagicRoot) {
				let t = e[2] === `?` && Y(e[3]) ? 6 : 4, n = e[0] === `` && e[1] === `` ? e.slice(0, t).map((e, t) => t === 2 && e === `?` ? e : this.#O(e)) : [];
				if (n.length && !n.includes(void 0)) return [...n.map((e) => this.#d(e)), ...e.slice(t).map((e) => this.parse(e))];
				if (J(e[0])) return [this.#d(e[0]), ...e.slice(1).map((e) => this.parse(e))];
			}
			return e.map((e) => this.parse(e));
		});
		if (this.set = r.filter((e) => e.indexOf(!1) === -1), this.isWindows) for (let e = 0; e < this.set.length; e++) {
			let t = this.set[e];
			t[0] === `` && t[1] === `` && this.globParts[e][2] === `?` && (J(t[3]) || Y(this.globParts[e][3])) && (Y(this.globParts[e][3]) && (t[3] = `UNC`), t[2] = `?`);
		}
		t.noext || this.mergeRows(), this.#c = !1, this.set.forEach((e, t) => {
			for (let n = 0; n < e.length; n++) e[n] === oo && (e[n] = this.parse(this.globParts[t][n]));
		});
	}
	mergeRows() {
		let e = !0, t = 4 * this.set.length;
		for (; e && t > 0;) {
			if (e = !1, this.set.length < 2) return;
			t -= this.set.length;
			let { keys: n, rekey: r } = this.#p(), i = Math.max(0, ...this.set.map((e) => e.length)), a = this.set.length + 1;
			for (let t = 0; t < i; t++) {
				let i = /* @__PURE__ */ new Map();
				this.set.forEach((e, r) => {
					if (!(e[t] instanceof lr || e[t] === oo) || !ua(this.globParts[r][t])) return;
					let { pre: o, suf: s } = n[r], c = o[t] * a + s[t + 1], l = i.get(c);
					l ? l.push(r) : i.set(c, [r]);
				});
				let o = /* @__PURE__ */ new Set();
				for (let e of i.values()) {
					if (e.length < 2) continue;
					let [n, ...i] = e, a = `@(${e.map((e) => this.globParts[e][t]).join(`|`)})`;
					if (!(a.length > 65536 || ca(a) > 256)) {
						this.globParts[n][t] = a, this.set[n][t] = this.parse(a), r(n, t);
						for (let e of i) o.add(e);
					}
				}
				if (o.size) {
					if (e = !0, this.set = this.set.filter((e, t) => !o.has(t)), this.globParts = this.globParts.filter((e, t) => !o.has(t)), this.set.length < 2) return;
					n = n.filter((e, t) => !o.has(t));
				}
			}
		}
	}
	#p() {
		let e = /* @__PURE__ */ new Map(), t = (t) => {
			let n = e.get(t);
			return n === void 0 && e.set(t, n = e.size), n;
		}, n = this.globParts.map((e) => e.map(t)), r = e.size + this.globParts.length, i = Math.max(0, ...n.map((e) => e.length)), a = n.map((e) => ({
			pre: [0],
			suf: Array(e.length + 1).fill(0)
		})), o = [];
		for (let e = 0; e < i; e++) {
			let t = /* @__PURE__ */ new Map();
			o.push(t), n.forEach((n, i) => {
				if (e >= n.length) return;
				let { pre: o } = a[i], s = o[e] * r + n[e], c = t.get(s);
				c === void 0 && t.set(s, c = t.size + 1), o.push(c);
			});
		}
		for (let e = i - 1; e >= 0; e--) {
			let t = /* @__PURE__ */ new Map();
			n.forEach((n, i) => {
				if (e >= n.length) return;
				let { suf: o } = a[i], s = o[e + 1] * r + n[e], c = t.get(s);
				c === void 0 && t.set(s, c = t.size + 1), o[e] = c;
			});
		}
		return {
			keys: a,
			rekey: (e, n) => {
				let i = this.globParts[e], { pre: s } = a[e];
				for (let e = n; e < i.length; e++) {
					let n = o[e], a = s[e] * r + t(i[e]), c = n.get(a);
					c === void 0 && n.set(a, c = n.size + 1), s[e + 1] = c;
				}
			}
		};
	}
	preprocess(e) {
		if (this.pattern.includes(`\\.`)) for (let t of e) for (let e = 0; e < t.length; e++) no.test(t[e]) && (t[e] = t[e].replaceAll(`\\`, ``));
		if (this.options.noglobstar) for (let t of e) for (let e = 0; e < t.length; e++) t[e] === `**` && (t[e] = `*`);
		let { optimizationLevel: t = 1 } = this.options;
		return t >= 2 ? (e = this.firstPhasePreProcess(e), e = this.secondPhasePreProcess(e)) : e = t >= 1 ? this.levelOneOptimize(e) : this.adjascentGlobstarOptimize(e), e;
	}
	adjascentGlobstarOptimize(e) {
		return e.map((e) => {
			let t = -1;
			for (; (t = e.indexOf(`**`, t + 1)) !== -1;) {
				let n = t;
				for (; e[n + 1] === `**`;) n++;
				n !== t && e.splice(t, n - t);
			}
			return e;
		});
	}
	levelOneOptimize(e) {
		return e.map((e) => {
			let t = e.length > 1 && e[0] === ``, n = this.#f(e) + 1;
			return (e = e.reduce((e, t) => {
				let r = e[e.length - 1];
				return t === `**` && r === `**` ? e : t === `..` && e.length > n && r && r !== `..` && r !== `.` && r !== `**` ? (e.pop(), e) : (e.push(t), e);
			}, [])).length === 0 ? [``] : t && e.length === 1 && e[0] === `` ? [``, ``] : e;
		});
	}
	#m(e) {
		let t = !this.isWindows || !e.includes(`\\`) ? `/` : e.includes(`/`) ? `both` : `\\`, n = this.#e ? 0 : -1, r = ``, i = 0, a, o = 0, s = !!this.options.dot;
		e: for (let c = 0; c < this.set.length; c++) {
			let l = this.set[c], u = l[l.length - 1], d = n !== -1 && this.#o[c] && u !== U;
			if (d && n === 0) {
				let s = ao(e, e.length, t);
				if (i = s + 1, (r = e.slice(i)) === `` && s >= 0) {
					let n = s;
					for (; n > 0 && Q(e.charCodeAt(n - 1), t);) n--;
					o = n === 0 ? 0 : ao(e, n - 1, t) + 1, a = e.slice(o, n);
				}
				let c = this.#n && (K(r) || r === `` && a !== void 0 && K(a));
				n = c ? -1 : 1, d = !c;
			}
			let f = -1;
			if (d && typeof u == `string` && (f = to(u, r, i, a, o)) === -1) continue;
			if (this.#t) {
				for (let t of this.#i[c]) if (!e.includes(t)) continue e;
			}
			if (d && typeof u == `object` && (f = to(u, r, i, a, o)) === -1) continue;
			let p = this.#a[c];
			if (p === `base` && d) return `yes`;
			if (p === `tail` && d) {
				if (this.#n && Z(e, 0, f, !0, t)) return `maybe`;
				if (!Z(e, 0, f, s, t)) return `yes`;
			} else if (p === `mid` || p === `head`) {
				let n = this.#g(e, l, p === `head`, s, t);
				if (n !== `no`) return n;
			} else return `maybe`;
		}
		return `no`;
	}
	#h(e, t, n) {
		let r = !!this.options.dot, i = e.length;
		if (n === `head`) {
			if (i < 2 || !q(t[0], e[0])) return !1;
			for (let t = 1; t < i; t++) if (!X(e[t], r)) return !1;
			return !0;
		}
		let a = t[1];
		if (n === `tail`) {
			let t = i - 1;
			if (!q(a, e[t]) && (e[t] !== `` || i === 1 || !q(a, e[--t]))) return !1;
			for (let n = 0; n < t; n++) if (!X(e[n], r)) return !1;
			return !0;
		}
		for (let t = 0; t < i; t++) {
			if (q(a, e[t]) && t + 1 < i) {
				let n = t + 1;
				for (; n < i && X(e[n], r);) n++;
				if (n === i) return !0;
			}
			if (!X(e[t], r)) return !1;
		}
		return !1;
	}
	#g(e, t, n, r, i) {
		if (this.#n && Z(e, 0, e.length, !0, i)) return `maybe`;
		let a = t[+!n], o = 0;
		for (let t = io(e, o, i); t !== -1; t = io(e, o, i)) {
			let s = t + 1;
			for (; s < e.length && Q(e.charCodeAt(s), i);) s++;
			if ((typeof a == `string` ? t - o === a.length && e.startsWith(a, o) : q(a, e.slice(o, t))) && !Z(e, s, e.length, r, i)) return `yes`;
			if (n || Z(e, o, s, r, i)) return `no`;
			o = s;
		}
		return `no`;
	}
	#_(e) {
		let t = da;
		return t?.f === e && t.isWindows === this.isWindows && t.preserveMultipleSlashes === this.preserveMultipleSlashes && t.normalize === this.#r ? t : void 0;
	}
	#v(e) {
		let { isWindows: t, preserveMultipleSlashes: n } = this, r = this.#k(t ? e.split(`\\`).join(`/`) : e), i = this.#r;
		return i && (r = r.map((e) => e.normalize(i))), da = {
			f: e,
			isWindows: t,
			preserveMultipleSlashes: n,
			normalize: i,
			parts: r
		};
	}
	#y(e, t) {
		return this.isWindows && t === 2 && e[t] === `.` && e[0] === `` && e[1] === ``;
	}
	#b(e) {
		let t = [...e], n = !1;
		do {
			if (n = !1, !this.preserveMultipleSlashes) {
				for (let e = 1; e < t.length - 1; e++) {
					let r = t[e];
					e === 1 && r === `` && t[0] === `` || this.#y(t, e) || (r === `.` || r === ``) && (n = !0, t.splice(e, 1), e--);
				}
				t[0] === `.` && t.length === 2 && (t[1] === `.` || t[1] === ``) && (n = !0, t.pop());
			}
			let e = this.#f(t) + 1, r = e;
			for (; (r = t.indexOf(`..`, r + 1)) !== -1;) {
				let i = t[r - 1];
				i && i !== `.` && i !== `..` && (n = !0, t.splice(r - 1, 2), r = Math.max(r - 2, e));
			}
		} while (n);
		return t.length === 0 ? [``] : e.length > 1 && e[0] === `` && t.length === 1 && t[0] === `` ? [``, ``] : t;
	}
	firstPhasePreProcess(e) {
		let t = I(this.options.braceExpandMax) ?? ei, n = 0, r = !1;
		do {
			r = !1;
			for (let i of e) {
				let a = i.length > 1 && i[0] === ``, o = -1;
				for (; (o = i.indexOf(`**`, o + 1)) !== -1;) {
					let a = o;
					for (; i[a + 1] === `**`;) a++;
					a > o && i.splice(o + 1, a - o);
					let s = i[o + 1], c = i[o + 2], l = i[o + 3];
					if (s !== `..` || !c || c === `.` || c === `..` || !l || l === `.` || l === `..`) continue;
					let u = i.length - 1;
					if (e.length >= t || n + u > 1e6) throw RangeError(`optimizationLevel 2: too many patterns from '**/..'`);
					r = !0, i.splice(o, 1);
					let d = i.slice(0);
					d[o] = `**`, n += u, e.push(d), o--;
				}
				if (!this.preserveMultipleSlashes) {
					for (let e = 1; e < i.length - 1; e++) {
						let t = i[e];
						e === 1 && t === `` && i[0] === `` || this.#y(i, e) || (t === `.` || t === ``) && (r = !0, i.splice(e, 1), e--);
					}
					i[0] === `.` && i.length === 2 && (i[1] === `.` || i[1] === ``) && (r = !0, i.pop());
				}
				let s = this.#f(i) + 1, c = s;
				for (; (c = i.indexOf(`..`, c + 1)) !== -1;) {
					let e = i[c - 1];
					if (e && e !== `.` && e !== `..` && e !== `**`) {
						r = !0;
						let e = c === 1 && i[c + 1] === `**` ? [`.`] : [];
						i.splice(c - 1, 2, ...e), i.length === 0 && i.push(``), c = Math.max(c - 2, s);
					}
				}
				a && i.length === 1 && i[0] === `` && i.push(``);
			}
		} while (r);
		return e;
	}
	secondPhasePreProcess(e) {
		let t = /* @__PURE__ */ new Set(), n = e.filter((e) => {
			let n = e.join(`/`);
			return !t.has(n) && (t.add(n), !0);
		}), r = /* @__PURE__ */ new Map();
		for (let e of n) {
			let t = [];
			for (let n = 0; n < e.length; n++) e[n] === `*` && t.push(n);
			t.length && r.set(t.join(`,`), t);
		}
		return !r.size || n.length * r.size > 1e5 ? n : n.filter((e) => {
			for (let n of r.values()) {
				if (n[n.length - 1] >= e.length) continue;
				let r = [...e], i = !0, a = !1;
				for (let t of n) {
					let n = e[t];
					if (n !== `*`) {
						if (!this.#x(n)) {
							i = !1;
							break;
						}
						r[t] = `*`, a = !0;
					}
				}
				if (i && a && t.has(r.join(`/`))) return !1;
			}
			return !0;
		});
	}
	#x(e) {
		if (!e || e === `**`) return !1;
		if (!this.#r && !e.includes(`.`)) return !0;
		if (this.#r || /[\\[(]/.test(e)) {
			let t = sa(e, !!this.options.noext);
			if (t === void 0) return !1;
			e = this.#d(t);
		}
		return X(e, !!this.options.dot);
	}
	parseNegate() {
		if (this.nonegate) return;
		let e = this.pattern, t = !1, n = 0;
		for (let r = 0; r < e.length && e.charAt(r) === `!`; r++) t = !t, n++;
		n && (this.pattern = e.slice(n)), this.negate = t;
	}
	#S(e, t, n, r) {
		let i = 0, a = 0, o = this.isWindows ? ro(t) : -1, s = o === -1 ? -1 : ro(n);
		if (s !== -1) {
			let e = n[s], r = n[s + 1];
			typeof e != `string` || typeof r != `string` ? (i = o, a = s) : t[o].toLowerCase() === e.toLowerCase() && t[o + 1].toLowerCase() === r.toLowerCase() && (i = o + 2, a = s + 2);
		} else if (this.isWindows) {
			let t = typeof e[0] == `string` && /^[a-z]:$/i.test(e[0]), r = !t && e[0] === `` && e[1] === `` && e[2] === `?` && /^[a-z]:$/i.test(e[3]), o = typeof n[0] == `string` && /^[a-z]:$/i.test(n[0]), s = !o && n[0] === `` && n[1] === `` && n[2] === `?` && typeof n[3] == `string` && /^[a-z]:$/i.test(n[3]), c = r ? 3 : t ? 0 : void 0, l = s ? 3 : o ? 0 : void 0;
			if (typeof c == `number` && typeof l == `number`) {
				let [t, r] = [e[c], n[l]];
				t.toLowerCase() === r.toLowerCase() && (a = l + 1, i = c + 1);
			}
		}
		return e = t, n.includes(U) ? this.#C(e, n, r, i, a) : this.#E(e, n, r, i, a);
	}
	#C(e, t, n, r, i) {
		let { head: a, body: o, tail: s, segments: c } = this.#w(t, n, i);
		if (a.length) {
			let t = r + a.length;
			if (!this.#E(e, a, n, r, 0, t)) return !1;
			r += a.length, i += a.length;
		}
		let l = 0;
		if (s.length) {
			if (s.length + r > e.length) return !1;
			let t = e.length - s.length;
			if (this.#E(e, s, n, t, 0)) l = s.length;
			else {
				if (e[e.length - 1] !== `` || r + s.length === e.length || (t--, !this.#E(e, s, n, t, 0))) return !1;
				l = s.length + 1;
			}
		}
		if (!o.length) {
			let t = !!l;
			for (let n = r; n < e.length - l; n++) {
				let r = String(e[n]);
				if (t = !0, r === `.` || r === `..` || !this.options.dot && r.startsWith(`.`)) return !1;
			}
			return n || t;
		}
		return !!this.#T(e, c, e.length - l, r, 0, n, 0, !!l, Array(c.length).fill(-1));
	}
	#w(e, t, n) {
		let r = this.#u.get(e);
		r || (r = [], this.#u.set(e, r));
		let i = n * 2 + +!!t, a = r[i];
		if (a) return a;
		let o = e.indexOf(U, n), s = e.lastIndexOf(U), c = e.slice(n, o), l = e.slice(o + 1, t ? void 0 : s), u = t ? [] : e.slice(s + 1), d = [[[], 0]], f = d[0], p = 0, m = [0];
		for (let e of l) e === U ? (m.push(p), f = [[], 0], d.push(f)) : (f[0].push(e), p++);
		d.forEach((e, t) => {
			e[1] = p - m[t];
		});
		let h = {
			head: c,
			body: l,
			tail: u,
			segments: d
		};
		return r[i] = h, h;
	}
	#T(e, t, n, r, i, a, o, s, c) {
		let l = t[i];
		if (!l) {
			if (a) return r >= n || r === n - 1 && e[r] === ``;
			for (let t = r; t < n; t++) {
				s = !0;
				let n = e[t];
				if (n === `.` || n === `..` || !this.options.dot && n.startsWith(`.`)) return !1;
			}
			return s;
		}
		let [u, d] = l, f = a ? n : n - d;
		for (; r <= f;) {
			if (r <= c[i]) return !1;
			if (c[i] = r, this.#E(e, u, a, r, 0, r + u.length) && o < this.maxGlobstarRecursion) {
				let l = this.#T(e, t, n, r + u.length, i + 1, a, o + 1, s, c);
				if (l !== !1) return l;
			}
			if (r === f) break;
			let l = e[r];
			if (l === `.` || l === `..` || !this.options.dot && l.startsWith(`.`)) return !1;
			r++;
		}
		return a || null;
	}
	#E(e, t, n, r, i, a = e.length) {
		let o, s, c, l;
		for (o = r, s = i, l = Math.min(a, e.length), c = t.length; o < l && s < c; o++, s++) {
			let n = t[s], r = e[o];
			if (n === !1 || n === U || !q(n, r)) return !1;
		}
		if (o === l && s === c) return !0;
		if (o === l) return n;
		if (s === c) return o === l - 1 && e[o] === ``;
		throw Error(`wtf?`);
	}
	braceExpand() {
		return G(this.pattern, this.options);
	}
	#D() {
		let { pattern: e } = this;
		if (this.options.nobrace) return this.braceExpand();
		let t = 57344;
		for (; e.includes(String.fromCharCode(t));) if (++t > 63743) return this.braceExpand();
		let n = String.fromCharCode(t), r = !1, i = e.replace(ra, (e, t, i) => {
			let a = Number(t), o = Number(i);
			return !Number.isSafeInteger(a) || !Number.isSafeInteger(o) || Math.abs(a - o) + 1 < 100 ? e : (r = !0, `${n}${t}..${i}${n}`);
		});
		if (!r) return this.braceExpand();
		let a = G(i, this.options);
		for (let e of a) for (let t of e.split(`/`)) {
			let e = t.indexOf(`[`);
			if (e !== -1 && e < t.lastIndexOf(n) || !this.options.noext && ia(t, n)) return this.braceExpand();
		}
		return this.#l = n, a;
	}
	#O(e) {
		let t = this.#l;
		return t && e.includes(t) ? void 0 : sa(e, !!this.options.noext);
	}
	parse(e) {
		F(e);
		let t = this.options;
		if (e === `**`) return U;
		if (e === ``) return ``;
		let { nocase: n, nocaseMagicOnly: r, noext: i = !1, dot: a, normalize: o } = t, s = this.#O(e);
		if (s !== void 0) {
			let e = this.#d(s);
			if (!n || r || e.toUpperCase() === e.toLowerCase()) return e;
		}
		if (this.#c) return oo;
		let c = this.#s.get(e);
		return c || (i || la(e), c = new lr(e, {
			nocase: n,
			noext: i,
			dot: a,
			normalize: o,
			...this.#l && { rangeMark: this.#l }
		}), this.#s.set(e, c)), c;
	}
	#k(e) {
		return this.preserveMultipleSlashes ? e.split(`/`) : this.isWindows && /^\/\/[^/]+/.test(e) ? [``, ...e.split(/\/+/)] : e.split(/\/+/);
	}
	match(e, t = this.partial) {
		if (this.comment) return !1;
		if (this.empty) return e === ``;
		if (e === `/` && t) return !0;
		let n = this.options, r = this.#_(e);
		if (!r) {
			if (!t && !this.#r && (this.#e || this.#t) && eo !== e) {
				eo = e;
				let t = this.#m(e);
				if (t === `no`) return !n.flipNegate && this.negate;
				if (t === `yes`) return n.flipNegate ? !0 : !this.negate;
			}
			r = this.#v(e);
		}
		let i = r.parts, a = this.#n ? r.resolved ??= this.#b(i) : i, o = this.set, s = i[i.length - 1];
		if (!s) for (let e = i.length - 2; !s && e >= 0; e--) s = i[e];
		for (let e = 0; e < o.length; e++) {
			let r = o[e], c = t ? void 0 : this.#a[e];
			if (!t && r.length === 1 && r[0] === `` ? a.length === 1 && a[0] === `` : c === `base` ? q(r[0], s) : c ? this.#h(a, r, c) : n.matchBase && r.length === 1 ? this.#S([s], [s], r, t) : this.#S(i, a, r, t)) return n.flipNegate ? !0 : !this.negate;
		}
		return !n.flipNegate && this.negate;
	}
	static defaults(e) {
		return R.defaults(e).Minimatch;
	}
};
R.Minimatch = $, R.escape = ur, R.unescape = dr;
// packages/core/src/path-matcher.ts
var trimTrailingUnescapedSpaces = (pattern) => {
	let end = pattern.length;
	while (end > 0 && pattern[end - 1] === " ") {
		let backslashes = 0;
		for (let index = end - 2; index >= 0 && pattern[index] === "\\"; index--) backslashes++;
		if (backslashes % 2 === 1) break;
		end--;
	}
	return pattern.slice(0, end);
};
var compileRule = (pattern) => {
	let source = trimTrailingUnescapedSpaces(pattern);
	if (!source || source.startsWith("#")) return void 0;
	const negated = source.startsWith("!");
	if (negated) source = source.slice(1);
	const directoryOnly = source.endsWith("/") && !source.endsWith("/**/");
	if (directoryOnly) source = source.slice(0, -1);
	else if (source.endsWith("/**/")) source = source.slice(0, -1);
	const anchored = source.startsWith("/");
	if (anchored) source = source.slice(1);
	if (!source) return void 0;
	return {
		directoryOnly,
		negated,
		matcher: new $(source, {
			dot: true,
			matchBase: !anchored && !source.includes("/"),
			nobrace: true,
			nocomment: true,
			noext: true,
			nonegate: true,
			platform: "linux"
		})
	};
};
/** Compiles ordered gitignore-style patterns into a path predicate. */
var createPathMatcher = (patterns) => {
	const rules = patterns.flatMap((pattern) => {
		const rule = compileRule(pattern);
		return rule ? [rule] : [];
	});
	return (path) => {
		const segments = path.split("/").filter(Boolean);
		for (const [index] of segments.entries()) {
			const candidate = segments.slice(0, index + 1).join("/");
			const directory = index < segments.length - 1;
			let ignored = false;
			for (const rule of rules) {
				if (rule.directoryOnly && !directory) continue;
				if (rule.matcher.match(candidate)) ignored = !rule.negated;
			}
			if (directory && ignored) return true;
			if (!directory) return ignored;
		}
		return false;
	};
};
// packages/core/src/category-matching.ts
var conventionalParser = new CommitParser({
	headerPattern: /^(\w*)(?:\((.*)\))?!?: (.*)$/,
	breakingHeaderPattern: /^(\w*)(?:\((.*)\))?!: (.*)$/
});
var priority = {
	patch: 1,
	minor: 2,
	major: 3
};
var unique = (values) => [...new Set(values)];
var getPullRequestLabels = (pullRequest) => (pullRequest.labels ?? []).filter((label) => label.length > 0);
var matchesValues = (actualValues, expectedValues, mode) => {
	const actual = unique(actualValues);
	const expected = unique(expectedValues);
	if (expected.length === 0) return true;
	switch (mode) {
		case "all": return expected.every((value) => actual.includes(value));
		case "only": return actual.length > 0 && actual.every((value) => expected.includes(value));
		case "exactly": return actual.length === expected.length && actual.every((value) => expected.includes(value));
		default: return expected.some((value) => actual.includes(value));
	}
};
var matchesPullRequestPaths = (condition, pullRequest) => {
	if (condition.paths.length === 0) return true;
	const changedFiles = unique(pullRequest.changedFiles ?? []);
	if (changedFiles.length === 0) return false;
	const matchers = unique(condition.paths).map((path) => createPathMatcher([path]));
	const allPatternsMatch = matchers.every((matcher) => changedFiles.some(matcher));
	const onlyPatternsMatch = changedFiles.every((file) => matchers.some((matcher) => matcher(file)));
	switch (condition["paths-mode"]) {
		case "all": return allPatternsMatch;
		case "only": return onlyPatternsMatch;
		case "exactly": return allPatternsMatch && onlyPatternsMatch;
		default: return changedFiles.some((file) => matchers.some((matcher) => matcher(file)));
	}
};
var parseConventionalTitle = (title) => {
	if (!title) return void 0;
	const parsed = conventionalParser.parse(title);
	if (typeof parsed.type !== "string") return void 0;
	return {
		type: parsed.type,
		scope: typeof parsed.scope === "string" ? parsed.scope : void 0,
		breaking: parsed.notes.length > 0
	};
};
var matchesConventionalTitle = (condition, pullRequest) => {
	if (!condition.conventional) return true;
	const parsed = parseConventionalTitle(pullRequest.title);
	if (!parsed) return false;
	const { types, scopes, breaking } = condition.conventional;
	return (types.length === 0 || types.includes(parsed.type)) && (scopes.length === 0 || parsed.scope !== void 0 && scopes.includes(parsed.scope)) && (breaking === void 0 || breaking === parsed.breaking);
};
var matchesCategoryCondition = (condition, pullRequest) => matchesValues(getPullRequestLabels(pullRequest), condition.labels, condition["labels-mode"]) && matchesPullRequestPaths(condition, pullRequest) && matchesConventionalTitle(condition, pullRequest);
var matchesCategory = (category, pullRequest) => category.when.length === 0 || category.when.some((condition) => matchesCategoryCondition(condition, pullRequest));
var selectCategories = (categories, pullRequest) => {
	const matched = [];
	for (const category of categories) {
		if (category.when.length === 0) continue;
		if (!matchesCategory(category, pullRequest)) continue;
		matched.push(category);
		if (category.exclusive) break;
	}
	const fallback = categories.find((category) => category.when.length === 0);
	return {
		categories: matched.length > 0 ? matched : fallback ? [fallback] : [],
		usedFallback: matched.length === 0 && fallback !== void 0
	};
};
/**
* Evaluates every category concern for one change in one deterministic pass.
*/
var evaluateCategories = (pullRequest, categories) => {
	const preIncludes = categories.filter((category) => category.type === "pre-include");
	const preExcludes = categories.filter((category) => category.type === "pre-exclude");
	const includedByPrecondition = preIncludes.length === 0 || preIncludes.some((category) => matchesCategory(category, pullRequest));
	const excluded = includedByPrecondition && preExcludes.some((category) => matchesCategory(category, pullRequest));
	const included = includedByPrecondition && !excluded;
	const changelog = included ? selectCategories(getChangelogCategories(categories), pullRequest) : {
		categories: [],
		usedFallback: false
	};
	const version = included ? selectCategories(getVersionResolverCategories(categories), pullRequest) : {
		categories: [],
		usedFallback: false
	};
	const highest = [...changelog.categories, ...version.categories].map((category) => category["semver-increment"]).filter((increment) => increment in priority).reduce((current, increment) => !current || priority[increment] > priority[current] ? increment : current, void 0);
	const matchedCategories = [
		...preIncludes.filter((category) => matchesCategory(category, pullRequest)),
		...includedByPrecondition ? preExcludes.filter((category) => matchesCategory(category, pullRequest)) : [],
		...changelog.categories,
		...version.categories
	];
	const actualLabels = getPullRequestLabels(pullRequest);
	return {
		included,
		excluded,
		matchedLabels: unique(matchedCategories.flatMap((category) => category.when.filter((condition) => matchesCategoryCondition(condition, pullRequest)).flatMap((condition) => condition.labels.filter((label) => actualLabels.includes(label))))).sort(),
		changelogCategories: changelog.categories,
		versionResolverCategories: version.categories,
		usedChangelogFallback: changelog.usedFallback,
		usedVersionFallback: version.usedFallback,
		fallbackOnly: included && (changelog.categories.length > 0 || version.categories.length > 0) && changelog.categories.every((category) => category.when.length === 0) && version.categories.every((category) => category.when.length === 0),
		versionIncrement: highest
	};
};
var filterChangesByPreCategories = (changes, categories) => changes.filter((change) => evaluateCategories(changeForCategory(change), categories).included);
var needsPullRequestChangedFiles = (categories) => categories.some((category) => category.when.some((condition) => condition.paths.length > 0));
var getChangelogCategories = (categories) => categories.filter((category) => category.type === "changelog");
var getVersionResolverCategories = (categories) => categories.filter((category) => category.type === "version-resolver");
// packages/core/src/config/common-config.schema.ts
/**
* Configuration parameters that can be specified in both
* the config file or the action input.
*
* Default values cannot be defined here,
* as action inputs may override config file values.
*
* @see merge-input-and-config.ts for how the merging of config and input is handled, including default values.
*/
var commonConfigSchema = object({
	/**
	* Whether the release should be marked as latest, or `legacy` to let GitHub choose.
	*/
	latest: stringbool().or(boolean()).or(literal("legacy")).optional(),
	/**
	* Whether to draft a prerelease, with changes since another prerelease (if applicable). Default `false`.
	*/
	prerelease: stringbool().or(boolean()).optional(),
	/**
	* A string indicating an identifier (alpha, beta, rc, etc), to increment the prerelease version. This automatically enables `prerelease` when both values come from the same config location; explicit action inputs still take precedence. Default `''`.
	*/
	"prerelease-identifier": string().optional(),
	/**
	* When looking for the last published release to scan changes up-to, include pre-releases. Has no effect if using `prerelease: true` (already enabled). Default `false`.
	*/
	"include-pre-releases": stringbool().or(boolean()).optional(),
	/**
	* The release target, i.e. branch, commit SHA, or fully qualified tag or pull request ref it should point to. Tag and pull request refs are resolved to commit SHAs. Defaults to the branch that release-drafter runs for, e.g. `main` when configured to run on pushes to `main`.
	*/
	commitish: string().optional(),
	/**
	* A string that would be added before the template body.
	*/
	header: string().optional(),
	/**
	* A string that would be added after the template body.
	*/
	footer: string().optional(),
	/**
	* Filter releases whose tag names satisfy this SemVer range.
	*/
	"filter-by-range": string().optional()
});
// packages/core/src/config/config.schema.ts
/**
* A single set of predicates that are combined with AND logic.
* All specified predicates must be satisfied for a change to match.
*/
var changeConditionSchema = object({
	/**
	* Conventional commit predicate: matches a change whose title or message
	* follows the conventional commit shape, e.g. `feat(api)!: add endpoint`.
	*/
	conventional: union([literal(true), object({
		/** Shorthand for one `types` entry. */
		type: string().min(1).optional(),
		/** Conventional commit types to match, e.g. `feat` or `fix`. */
		types: array(string().min(1)).optional().default([]),
		/** Shorthand for one `scopes` entry. */
		scope: string().min(1).optional(),
		/** Conventional commit scopes to match, e.g. `api` or `ui`. */
		scopes: array(string().min(1)).optional().default([]),
		/** Match titles with (`true`) or without (`false`) a breaking `!`. */
		breaking: boolean().optional()
	})]).optional(),
	/**
	* Label predicate: matches a change that carries this label.
	*
	* Shorthand for adding a single value to `labels`.
	* If `label` and `labels` are both specified, they are combined.
	*
	* Use `labels-mode` to configure how this label is compared to change labels.
	*/
	label: string().min(1).optional(),
	/**
	* Labels predicate: matches a change that carries these labels.
	*
	* `labels-mode` defaults to `any`, so the condition matches when the change
	* shares at least one configured label unless another mode is set.
	*
	* Use `labels-mode` to configure how these labels are compared to change labels.
	*/
	labels: array(string().min(1)).optional().default([]),
	/**
	* Matching mode for the `labels` predicate.
	*
	* Has no effect unless `label` or `labels` is configured in the same condition.
	*
	* The comparison is set-based (label order is ignored).
	*
	* - `any`: Change and configured labels overlap (current behavior).
	* - `all`: Change contains every configured label. Change can have more labels.
	* - `only`: Every change label is included in configured labels. Configured labels can specify more.
	* - `exactly`: Change labels and configured labels are the same set.
	*/
	"labels-mode": _enum([
		"any",
		"all",
		"only",
		"exactly"
	]).optional().default("any"),
	/**
	* Path predicate: matches a change that touched this path pattern. Supports glob patterns.
	*
	* Same as specifying a single `paths` value.
	* If `path` and `paths` are both specified, they are combined.
	*
	* Use `paths-mode` to configure how this path is matched against the pull
	* request's changed files.
	*/
	path: string().min(1).optional(),
	/**
	* Paths predicate: matches a change that touched any of these path patterns.
	* Values support glob patterns.
	*
	* If `path` and `paths` are both specified, they are combined before
	* `paths-mode` is applied.
	*
	* Use `paths-mode` to configure how these path patterns are compared to the
	* pull request's changed files.
	*/
	paths: array(string().min(1)).optional().default([]),
	/**
	* Matching mode for the `paths` predicate.
	*
	* Has no effect unless `path` or `paths` is configured in the same condition.
	*
	* The comparison is set-based (path order is ignored).
	*
	* - `any`: At least one changed file matched a configured path pattern.
	* - `all`: Every configured path pattern matched at least one changed file.
	* - `only`: Every changed file matched a configured path pattern.
	* - `exactly`: Every changed file matched a configured path pattern and every
	*   configured path pattern matched at least one changed file.
	*/
	"paths-mode": _enum([
		"any",
		"all",
		"only",
		"exactly"
	]).optional().default("any")
});
var changeConditionSchemaDefaults = changeConditionSchema.parse({});
var categorySchema = object({
	/**
	* Expanded in $TITLE in the category-template.
	*
	* Required when `type` is `changelog` (default).
	* This is enforced during merged-config validation rather than by this schema alone.
	*
	* May be omitted for non-changelog categories because
	* they are not rendered in the changelog output.
	*/
	title: string().min(1).optional(),
	/**
	* The type of the category.
	*
	* - `changelog`: Included in the generated changelog.
	* - `pre-include`: Keep only matching changes for later changelog categorization.
	* - `pre-exclude`: Exclude matching changes for later changelog categorization. Is run against changes that were included in category type `pre-include` if specified.
	* - `version-resolver`: Used solely to determine `$RESOLVED_VERSION` from the changes this category matches, without rendering a changelog section. Use `type: 'changelog'` (default) and `categories[*].semver-increment` instead if you mean this category to also be included in the changelog.
	*
	* `pre-include` always runs before `pre-exclude` in the pipeline.
	* Omitted values default to `changelog`.
	*
	* @default "changelog"
	*/
	type: _enum([
		"changelog",
		"pre-include",
		"pre-exclude",
		"version-resolver"
	]).optional().default("changelog"),
	/**
	* Whether changes included in this category should be excluded from other categories.
	*
	* Default behavior allows changes to appear in multiple categories if they match multiple category criteria.
	*
	* Only applicable to categories of `type: changelog` or `type: version-resolver`.
	* This only controls inclusion for a single category type at a time, so a change can still match
	* one exclusive changelog category and one exclusive version-resolver category.
	*
	* @default false
	*/
	exclusive: boolean().optional().default(false),
	/**
	* Collapses the category's change list into a `<details>`/`<summary>` block
	* when the number of changes is greater than this value.
	*
	* Only applicable to categories of `type: changelog`.
	*
	* Set to `0` to always collapse. Set to `-1` to disable collapsing.
	*
	* @default -1
	*/
	"collapse-after": number().int().min(-1).optional().default(-1),
	/**
	* Which version increment this category contributes to `$RESOLVED_VERSION`.
	*
	* For `type: changelog` categories, this applies to changes that end up assigned
	* to the category after changelog matching and `exclusive` handling.
	* For `type: version-resolver` categories, this applies to changes the category
	* matches directly, with a category that omits `when` acting as the fallback
	* when no other `type: version-resolver` category matches.
	*
	* If multiple categories contribute, the most severe increment wins.
	* For example, if one contributing category has `semver-increment: 'minor'`
	* and another has `semver-increment: 'patch'`, the resulting increment will
	* be `minor`.
	*
	* Applicable to categories of `type: changelog` and `type: version-resolver`.
	* Ignored for `type: pre-include` and `type: pre-exclude`.
	*
	* @default "patch"
	*/
	"semver-increment": _enum([
		"major",
		"minor",
		"patch"
	]).optional().default("patch"),
	/**
	* Compatibility shorthand for adding label matching to this category.
	*
	* Equivalent to adding the same `labels` predicate to every `when` condition.
	*
	* @deprecated Use `when.labels` instead.
	*/
	labels: array(string().min(1)).optional().default([]),
	/**
	* Compatibility shorthand for adding a single label match to this category.
	*
	* Equivalent to adding the same `label` predicate to every `when` condition.
	*
	* @deprecated Use `when.label` instead.
	*/
	label: string().min(1).optional(),
	/**
	* Conditions that determine whether a change belongs to this category.
	*
	* Can be specified as:
	* - A **single condition** (object): the change must satisfy all predicates in that condition.
	* - An **array of conditions**: the change must satisfy all predicates of **at least one**
	*   condition (OR logic across conditions, AND logic within each condition).
	*
	* An empty array (default) matches all changes.
	*
	* @example
	* # Shorthand: single condition (must have label "bug" AND touch "src/")
	* when:
	*   labels: [bug]
	*   paths: [src/**]
	*
	* @example
	* # Array: (label "bug" AND path "src/") OR (label "enhancement")
	* when:
	*   - labels: [bug]
	*     paths: [src/**]
	*   - labels: [enhancement]
	*/
	when: changeConditionSchema.or(array(changeConditionSchema)).optional().default([])
});
var categorySchemaDefaults = categorySchema.parse({});
var groupChangeSchema = object({
	/**
	* A regular expression literal, such as `/^Bump (?<group>.+) from (?<from>\S+) to (?<to>\S+)$/`, matched against the pull request title. A `group` capture group is required and holds the value changes are grouped by. Every further `group_<name>` capture group extends the value, so that changes are merged only when all of them match.
	*/
	pattern: string().min(1),
	/**
	* The template to use for `$CHANGE_TITLE` of a grouped entry. Expands `$GROUP`, every `$GROUP_<NAME>` and, for every other capture group, `$FIRST_<NAME>` and `$LAST_<NAME>`.
	*/
	"title-template": string().min(1)
});
var exclusiveConfigSchema = object({
	/**
	* Include commits that are not associated with a pull request as changes.
	*/
	"include-commits": boolean().optional().default(false),
	/**
	* The generic fallback template for every change.
	*/
	"change-template": string().optional().default("* $CHANGE_TITLE ($CHANGE_REFERENCE) $CHANGE_AUTHORS"),
	/**
	* An optional pull-request-specific template. Falls back to change-template.
	*/
	"pr-template": string().optional(),
	/**
	* An optional commit-specific template. Falls back to change-template.
	*/
	"commit-template": string().optional(),
	/**
	* The template to use for each author in `$CHANGE_AUTHORS`.
	*/
	"change-author-template": string().optional().default("$AUTHOR_MENTION"),
	/**
	* Exclude bot co-authors from `$CHANGE_AUTHORS`. Pull request authors are always retained.
	*/
	"change-authors-exclude-bots": boolean().optional().default(false),
	/**
	* The separator to use between authors in `$CHANGE_AUTHORS`.
	*/
	"change-authors-separator": string().optional().default(", "),
	/**
	* An optional separator to use before the final author in `$CHANGE_AUTHORS`.
	*/
	"change-authors-final-separator": string().optional(),
	/**
	* Characters to escape in change titles when inserting them into a change template so that they are not interpreted as Markdown format characters.
	*/
	"change-title-escapes": string().optional(),
	/**
	* Characters to escape in change bodies before template insertion. Uses title escaping rules with multiline backtick matches.
	*/
	"change-body-escapes": string().optional(),
	/**
	* The template to use for when there’s no changes.
	*/
	"no-changes-template": string().optional().default("* No changes"),
	/**
	* The template to use when calculating the next version number for the release. Useful for projects that don't use semantic versioning.
	*/
	"version-template": string().optional().default("$MAJOR.$MINOR.$PATCH$PRERELEASE"),
	/**
	* The template for the name of the draft release.
	*/
	"name-template": string().optional(),
	/**
	* A known prefix used to filter release tags. For matching tags, this prefix is stripped before attempting to parse the version.
	*/
	"tag-prefix": string().optional(),
	/**
	* The template for the tag of the draft release.
	*/
	"tag-template": string().optional(),
	/**
	* Exclude changes using labels.
	*
	* @deprecated Use a `type: pre-exclude` category with `when.labels` instead.
	*/
	"exclude-labels": array(string()).optional().default([]),
	/**
	* Include only the specified changes using labels.
	*
	* @deprecated Use a `type: pre-include` category with `when.labels` instead.
	*/
	"include-labels": array(string()).optional().default([]),
	/**
	* Restrict changes included in the release notes to only the changes that modified any of the paths in this array.
	* Supports files and directories.
	*
	* @deprecated Use a `type: pre-include` category with `when.paths` instead.
	*/
	"include-paths": array(string()).optional().default([]),
	/**
	* Exclude changes from the release notes if they modified any of the paths in this array.
	* Supports files and directories. If used with `include-paths`, the exclusion takes precedence.
	*
	* @deprecated Use a `type: pre-exclude` category with `when.paths` instead.
	*/
	"exclude-paths": array(string()).optional().default([]),
	/**
	* Exclude specific usernames from the generated `$CONTRIBUTORS` variable.
	*/
	"exclude-contributors": array(string()).optional().default([]),
	/**
	* The template to use for each new contributor in `$NEW_CONTRIBUTORS`.
	*/
	"new-contributor-template": string().optional().default("* $AUTHOR_MENTION made their first contribution in $CHANGE_REFERENCE"),
	/**
	* The template to use for `$NEW_CONTRIBUTORS` when there are no new contributors to list.
	*/
	"no-new-contributor-template": string().optional().default("* No new contributors"),
	/**
	* The template to use for `$CONTRIBUTORS` when there's no contributors to list.
	*/
	"no-contributors-template": string().optional().default("No contributors"),
	/**
	* Sort changelog by change date or title.
	*/
	"sort-by": _enum(["date", "title"]).optional().default("date"),
	/**
	* Sort changelog in ascending or descending order.
	*/
	"sort-direction": _enum(["ascending", "descending"]).optional().default("descending"),
	/**
	* Filter previous releases to consider only those with the target matching `commitish`.
	*/
	"filter-by-commitish": boolean().optional().default(false),
	"pull-request-limit": number().int().positive().optional().default(5),
	/**
	* Size of the pagination window when walking the repo. Can avoid erratic 502s from Github. Default: `15`
	*/
	"history-limit": number().int().positive().optional().default(15),
	/**
	* Search and replace content in the generated changelog body.
	*/
	replacers: array(union([object({
		search: string().min(1),
		replace: string().min(0),
		section: never().optional(),
		/**
		* Where to apply the replacer. Defaults to `global`, the generated release body. Change title/body targets run before escaping.
		*/
		target: _enum([
			"global",
			"change-body",
			"change-title"
		]).optional(),
		/**
		* When search does not match, retain the current input (`full`, the default) or replace it with an empty string.
		*/
		"not-found": _enum(["empty", "full"]).optional()
	}), object({
		/** Select the section under an ATX heading, such as `## Release information`. */
		section: string().regex(/^#{1,6}[ \t]+(?=[^\r\n]*[^# \t\r\n])\S[^\r\n]*$/, "Use a nonempty ATX heading, such as ## Release information"),
		target: literal("change-body"),
		search: never().optional(),
		replace: never().optional(),
		"not-found": _enum(["empty", "full"]).optional()
	})])).optional().default([]),
	/**
	* Group changes whose titles share the same `group` into a single changelog entry.
	*/
	"group-changes": array(groupChangeSchema).optional().default([]),
	/**
	* Categorize changes
	*/
	categories: array(categorySchema).optional().default([]),
	/**
	* Adjust the `$RESOLVED_VERSION` variable using labels.
	*
	* @deprecated Use a category with a `semver-increment` instead. Use category[ies] with `type: version-resolver` to separate version resolution from changelog inclusion concerns.
	*/
	"version-resolver": object({
		major: object({ labels: array(string().min(1)) }).optional().default({ labels: [] }),
		minor: object({ labels: array(string().min(1)) }).optional().default({ labels: [] }),
		patch: object({ labels: array(string().min(1)) }).optional().default({ labels: [] }),
		default: _enum([
			"major",
			"minor",
			"patch"
		]).optional().default("patch")
	}).optional().default({
		major: { labels: [] },
		minor: { labels: [] },
		patch: { labels: [] },
		default: "patch"
	}),
	/**
	* The template to use for each category.
	*/
	"category-template": string().optional().default("## $TITLE"),
	/**
	* The template for the body of the draft release.
	* Optional as it may be inherited via `_extends`.
	*/
	template: string().optional().default("")
}).meta({
	title: "JSON schema for Release Drafter yaml files",
	id: "https://github.com/step-security/release-drafter/blob/main/drafter/schema.json"
});
var configSchema = exclusiveConfigSchema.and(commonConfigSchema);
var configSchemaDefaults = Object.fromEntries(Object.entries({
	...exclusiveConfigSchema.shape,
	...commonConfigSchema.shape
}).map(([key, value]) => {
	if (value instanceof ZodDefault) return [key, value.def.defaultValue];
	return [key, void 0];
}));
// node_modules/verkit/dist/comparison-CmVirWIW.js
var LETTER_DASH_NUMBER = "[a-zA-Z0-9-]";
var NUMERIC_IDENTIFIER = String.raw`0|[1-9]\d*`;
var NUMERIC_IDENTIFIER_LOOSE = String.raw`\d+`;
var NON_NUMERIC_IDENTIFIER = String.raw`\d*[a-zA-Z-]${LETTER_DASH_NUMBER}*`;
var MAIN_VERSION = String.raw`(${NUMERIC_IDENTIFIER})\.(${NUMERIC_IDENTIFIER})\.(${NUMERIC_IDENTIFIER})`;
var MAIN_VERSION_LOOSE = String.raw`(${NUMERIC_IDENTIFIER_LOOSE})\.(${NUMERIC_IDENTIFIER_LOOSE})\.(${NUMERIC_IDENTIFIER_LOOSE})`;
var PRERELEASE_IDENTIFIER = `(?:${NON_NUMERIC_IDENTIFIER}|${NUMERIC_IDENTIFIER})`;
var PRERELEASE_IDENTIFIER_LOOSE = `(?:${NON_NUMERIC_IDENTIFIER}|${NUMERIC_IDENTIFIER_LOOSE})`;
var PRERELEASE = String.raw`(?:-(${PRERELEASE_IDENTIFIER}(?:\.${PRERELEASE_IDENTIFIER})*))`;
var PRERELEASE_LOOSE = String.raw`(?:-?(${PRERELEASE_IDENTIFIER_LOOSE}(?:\.${PRERELEASE_IDENTIFIER_LOOSE})*))`;
var BUILD_IDENTIFIER = `${LETTER_DASH_NUMBER}+`;
var BUILD = String.raw`(?:\+(${BUILD_IDENTIFIER}(?:\.${BUILD_IDENTIFIER})*))`;
var FULL_PLAIN = `v?${MAIN_VERSION}${PRERELEASE}?${BUILD}?`;
var LOOSE_PLAIN = String.raw`[v=\s]*${MAIN_VERSION_LOOSE}${PRERELEASE_LOOSE}?${BUILD}?`;
var GREATER_LESS_THAN = "((?:<|>)?=?)";
var XRANGE_IDENTIFIER = String.raw`${NUMERIC_IDENTIFIER}|x|X|\*`;
var XRANGE_IDENTIFIER_LOOSE = String.raw`${NUMERIC_IDENTIFIER_LOOSE}|x|X|\*`;
var XRANGE_PLAIN = String.raw`[v=\s]*(${XRANGE_IDENTIFIER})(?:\.(${XRANGE_IDENTIFIER})(?:\.(${XRANGE_IDENTIFIER})(?:${PRERELEASE})?${BUILD}?)?)?`;
var XRANGE_PLAIN_LOOSE = String.raw`[v=\s]*(${XRANGE_IDENTIFIER_LOOSE})(?:\.(${XRANGE_IDENTIFIER_LOOSE})(?:\.(${XRANGE_IDENTIFIER_LOOSE})(?:${PRERELEASE_LOOSE})?${BUILD}?)?)?`;
var LONE_TILDE = "(?:~>?)";
var LONE_CARET = String.raw`(?:\^)`;
var COERCE_PLAIN = String.raw`(^|[^\d])(\d{1,${16}})(?:\.(\d{1,${16}}))?(?:\.(\d{1,${16}}))?`;
var COERCE = String.raw`${COERCE_PLAIN}(?:$|[^\d])`;
var COERCE_FULL = String.raw`${COERCE_PLAIN}(?:${PRERELEASE})?(?:${BUILD})?(?:$|[^\d])`;
function makeSafeRegexSource(source) {
	const replacements = [
		[String.raw`\s`, 1],
		[String.raw`\d`, 256],
		[LETTER_DASH_NUMBER, 250]
	];
	for (const [token, maximum] of replacements) source = source.split(`${token}*`).join(`${token}{0,${maximum}}`).split(`${token}+`).join(`${token}{1,${maximum}}`);
	return source;
}
function safeRegex(source, flags) {
	return new RegExp(makeSafeRegexSource(source), flags);
}
var FULL = safeRegex(`^${FULL_PLAIN}$`);
var LOOSE = safeRegex(`^${LOOSE_PLAIN}$`);
var NUMERIC$1 = /^\d+$/;
function formatComparableVersion(version) {
	const base = `${version.major}.${version.minor}.${version.patch}`;
	return version.prerelease?.length ? `${base}-${version.prerelease.join(".")}` : base;
}
function formatFullVersion(version) {
	const comparable = formatComparableVersion(version);
	return version.build?.length ? `${comparable}+${version.build.join(".")}` : comparable;
}
function parse(version, options = {}) {
	if (typeof version !== "string") return version;
	if (version.length > 256) throw new TypeError(`Version exceeds the maximum length of 256 characters`);
	const match = version.trim().match(options.loose ? LOOSE : FULL);
	if (!match) throw new TypeError(`Invalid version syntax: ${version}`);
	const major = Number(match[1]);
	const minor = Number(match[2]);
	const patch = Number(match[3]);
	if (major > Number.MAX_SAFE_INTEGER || major < 0) throw new TypeError(`Invalid major version: ${match[1]}`);
	if (minor > Number.MAX_SAFE_INTEGER || minor < 0) throw new TypeError(`Invalid minor version: ${match[2]}`);
	if (patch > Number.MAX_SAFE_INTEGER || patch < 0) throw new TypeError(`Invalid patch version: ${match[3]}`);
	const prerelease = match[4] ? match[4].split(".").map((identifier) => {
		if (NUMERIC$1.test(identifier)) {
			const numeric = Number(identifier);
			if (numeric >= 0 && numeric < Number.MAX_SAFE_INTEGER) return numeric;
		}
		return identifier;
	}) : void 0;
	return {
		build: match[5]?.split("."),
		major,
		minor,
		patch,
		prerelease
	};
}
function tryParse(version, options = {}) {
	try {
		return parse(version, options);
	} catch {
		return null;
	}
}
var NUMERIC = /^\d+$/;
function compareIdentifiers(left, right) {
	if (typeof left === "number" && typeof right === "number") return left === right ? 0 : left < right ? -1 : 1;
	const leftNumeric = NUMERIC.test(String(left));
	const rightNumeric = NUMERIC.test(String(right));
	const normalizedLeft = leftNumeric ? Number(left) : left;
	const normalizedRight = rightNumeric ? Number(right) : right;
	return normalizedLeft === normalizedRight ? 0 : leftNumeric && !rightNumeric ? -1 : rightNumeric && !leftNumeric ? 1 : normalizedLeft < normalizedRight ? -1 : 1;
}
function compareMainParsed(left, right) {
	return left.major === right.major ? left.minor === right.minor ? left.patch === right.patch ? 0 : left.patch < right.patch ? -1 : 1 : left.minor < right.minor ? -1 : 1 : left.major < right.major ? -1 : 1;
}
function comparePrereleaseParsed(left, right) {
	const leftPrerelease = left.prerelease;
	const rightPrerelease = right.prerelease;
	if (leftPrerelease?.length && !rightPrerelease?.length) return -1;
	if (!leftPrerelease?.length && rightPrerelease?.length) return 1;
	if (!leftPrerelease?.length && !rightPrerelease?.length) return 0;
	for (let index = 0;; index++) {
		const leftIdentifier = leftPrerelease?.[index];
		const rightIdentifier = rightPrerelease?.[index];
		if (leftIdentifier === void 0 && rightIdentifier === void 0) return 0;
		if (rightIdentifier === void 0) return 1;
		if (leftIdentifier === void 0) return -1;
		if (leftIdentifier !== rightIdentifier) return compareIdentifiers(leftIdentifier, rightIdentifier);
	}
}
function compareParsed(left, right) {
	return compareMainParsed(left, right) || comparePrereleaseParsed(left, right);
}
// node_modules/verkit/dist/set-BGFWKKE8.js
var STRICT_COMPARATOR = safeRegex(String.raw`^${GREATER_LESS_THAN}\s*(${FULL_PLAIN})$|^$`);
var LOOSE_COMPARATOR$1 = safeRegex(String.raw`^${GREATER_LESS_THAN}\s*(${LOOSE_PLAIN})$|^$`);
function formatComparator(comparator) {
	return comparator.version ? `${comparator.operator}${formatComparableVersion(comparator.version)}` : "";
}
function parseComparator(comparator, options = {}) {
	if (typeof comparator !== "string") return comparator;
	const normalized = comparator.trim().replaceAll(/\s+/g, " ");
	const match = normalized.match(options.loose ? LOOSE_COMPARATOR$1 : STRICT_COMPARATOR);
	if (!match) throw new TypeError(`Invalid comparator: ${normalized}`);
	const operator = match[1] === "=" ? "" : match[1] || "";
	const version = match[2] ? parse(match[2], options) : null;
	return {
		operator,
		options,
		value: version ? `${operator}${formatComparableVersion(version)}` : "",
		version
	};
}
function testParsedComparator(comparator, version) {
	if (!comparator.version) return true;
	const comparison = compareParsed(version, comparator.version);
	switch (comparator.operator) {
		case "": return comparison === 0;
		case ">": return comparison > 0;
		case ">=": return comparison >= 0;
		case "<": return comparison < 0;
		case "<=": return comparison <= 0;
	}
}
function comparatorAllowsPrerelease(comparator, version) {
	const allowed = comparator.version;
	return allowed !== null && !!allowed.prerelease?.length && allowed.major === version.major && allowed.minor === version.minor && allowed.patch === version.patch;
}
function testComparatorSet(set, version, options) {
	if (set.some((comparator) => !testParsedComparator(comparator, version))) return false;
	return !version.prerelease?.length || !!options.includePrerelease || set.some((comparator) => comparatorAllowsPrerelease(comparator, version));
}
// node_modules/verkit/dist/range-C5wjdo9a.js
function formatRange(range) {
	return range.sets.map((set) => set.map(formatComparator).join(" ")).join("||");
}
var BUILD_STRIP = new RegExp(BUILD, "g");
var BUILD_SAFE = safeRegex(BUILD);
var STRICT_HYPHEN = safeRegex(String.raw`^\s*(${XRANGE_PLAIN})\s+-\s+(${XRANGE_PLAIN})\s*$`);
var LOOSE_HYPHEN = safeRegex(String.raw`^\s*(${XRANGE_PLAIN_LOOSE})\s+-\s+(${XRANGE_PLAIN_LOOSE})\s*$`);
var COMPARATOR_TRIM = safeRegex(String.raw`(\s*)${GREATER_LESS_THAN}\s*(${LOOSE_PLAIN}|${XRANGE_PLAIN})`, "g");
var TILDE_TRIM = safeRegex(String.raw`(\s*)${LONE_TILDE}\s+`, "g");
var CARET_TRIM = safeRegex(String.raw`(\s*)${LONE_CARET}\s+`, "g");
var STRICT_TILDE = safeRegex(`^${LONE_TILDE}${XRANGE_PLAIN}$`);
var LOOSE_TILDE = safeRegex(`^${LONE_TILDE}${XRANGE_PLAIN_LOOSE}$`);
var STRICT_CARET = safeRegex(`^${LONE_CARET}${XRANGE_PLAIN}$`);
var LOOSE_CARET = safeRegex(`^${LONE_CARET}${XRANGE_PLAIN_LOOSE}$`);
var STRICT_XRANGE = safeRegex(String.raw`^${GREATER_LESS_THAN}\s*${XRANGE_PLAIN}$`);
var LOOSE_XRANGE = safeRegex(String.raw`^${GREATER_LESS_THAN}\s*${XRANGE_PLAIN_LOOSE}$`);
var STAR = safeRegex(String.raw`(<|>)?=?\s*\*`);
var GTE_ZERO = /^\s*>=\s*0\.0\.0\s*$/;
var GTE_ZERO_PRERELEASE = /^\s*>=\s*0\.0\.0-0\s*$/;
var LOOSE_COMPARATOR = safeRegex(String.raw`^${GREATER_LESS_THAN}\s*(${LOOSE_PLAIN})$|^$`);
function isWildcard(value) {
	return !value || String(value).toLowerCase() === "x" || String(value) === "*";
}
function hasInvalidWildcardOrder(major, minor, patch) {
	return isWildcard(major) && !isWildcard(minor) || isWildcard(minor) && Boolean(patch) && !isWildcard(patch);
}
function replaceTilde(comparator, options) {
	const expression = options.loose ? LOOSE_TILDE : STRICT_TILDE;
	const lowerPrerelease = options.includePrerelease ? "-0" : "";
	return comparator.replace(expression, (_match, major, minor, patch, prerelease) => {
		if (isWildcard(major)) return "";
		if (isWildcard(minor)) return `>=${major}.0.0${lowerPrerelease} <${Number(major) + 1}.0.0-0`;
		if (isWildcard(patch)) return `>=${major}.${minor}.0${lowerPrerelease} <${major}.${Number(minor) + 1}.0-0`;
		return prerelease ? `>=${major}.${minor}.${patch}-${prerelease} <${major}.${Number(minor) + 1}.0-0` : `>=${major}.${minor}.${patch} <${major}.${Number(minor) + 1}.0-0`;
	});
}
function replaceTildes(comparator, options) {
	return comparator.trim().split(/\s+/).map((part) => replaceTilde(part, options)).join(" ");
}
function replaceCaret(comparator, options) {
	const expression = options.loose ? LOOSE_CARET : STRICT_CARET;
	const lowerPrerelease = options.includePrerelease ? "-0" : "";
	return comparator.replace(expression, (_match, major, minor, patch, prerelease) => {
		if (isWildcard(major)) return "";
		if (isWildcard(minor)) return `>=${major}.0.0${lowerPrerelease} <${Number(major) + 1}.0.0-0`;
		if (isWildcard(patch)) return major === "0" ? `>=${major}.${minor}.0${lowerPrerelease} <${major}.${Number(minor) + 1}.0-0` : `>=${major}.${minor}.0${lowerPrerelease} <${Number(major) + 1}.0.0-0`;
		if (prerelease) return major === "0" ? minor === "0" ? `>=${major}.${minor}.${patch}-${prerelease} <${major}.${minor}.${Number(patch) + 1}-0` : `>=${major}.${minor}.${patch}-${prerelease} <${major}.${Number(minor) + 1}.0-0` : `>=${major}.${minor}.${patch}-${prerelease} <${Number(major) + 1}.0.0-0`;
		return major === "0" ? minor === "0" ? `>=${major}.${minor}.${patch} <${major}.${minor}.${Number(patch) + 1}-0` : `>=${major}.${minor}.${patch} <${major}.${Number(minor) + 1}.0-0` : `>=${major}.${minor}.${patch} <${Number(major) + 1}.0.0-0`;
	});
}
function replaceCarets(comparator, options) {
	return comparator.trim().split(/\s+/).map((part) => replaceCaret(part, options)).join(" ");
}
function replaceXRange(comparator, options) {
	const expression = options.loose ? LOOSE_XRANGE : STRICT_XRANGE;
	return comparator.trim().replace(expression, (match, rawOperator, rawMajor, rawMinor, rawPatch) => {
		let operator = rawOperator;
		let major = rawMajor;
		let minor = rawMinor;
		let patch = rawPatch;
		if (hasInvalidWildcardOrder(String(major), minor === void 0 ? void 0 : String(minor), patch === void 0 ? void 0 : String(patch))) return comparator;
		const wildcardMajor = isWildcard(major);
		const wildcardMinor = wildcardMajor || isWildcard(minor);
		const wildcardPatch = wildcardMinor || isWildcard(patch);
		if (operator === "=" && wildcardPatch) operator = "";
		if (wildcardMajor) return operator === ">" || operator === "<" ? "<0.0.0-0" : "*";
		let prerelease = options.includePrerelease ? "-0" : "";
		if (operator && wildcardPatch) {
			if (wildcardMinor) minor = 0;
			patch = 0;
			if (operator === ">") {
				operator = ">=";
				if (wildcardMinor) {
					major = Number(major) + 1;
					minor = 0;
				} else minor = Number(minor) + 1;
			} else if (operator === "<=") {
				operator = "<";
				if (wildcardMinor) major = Number(major) + 1;
				else minor = Number(minor) + 1;
			}
			if (operator === "<") prerelease = "-0";
			return `${operator}${major}.${minor}.${patch}${prerelease}`;
		}
		if (wildcardMinor) return `>=${major}.0.0${prerelease} <${Number(major) + 1}.0.0-0`;
		if (wildcardPatch) return `>=${major}.${minor}.0${prerelease} <${major}.${Number(minor) + 1}.0-0`;
		return match;
	});
}
function replaceXRanges(comparator, options) {
	return comparator.split(/\s+/).map((part) => replaceXRange(part, options)).join(" ");
}
function replaceHyphenRange(range, options) {
	const expression = options.loose ? LOOSE_HYPHEN : STRICT_HYPHEN;
	return range.replace(expression, (_match, rawFrom, fromMajor, fromMinor, fromPatch, fromPrerelease, _fromBuild, rawTo, toMajor, toMinor, toPatch, toPrerelease) => {
		let from = rawFrom;
		let to = rawTo;
		if (isWildcard(fromMajor)) from = "";
		else if (isWildcard(fromMinor)) from = `>=${fromMajor}.0.0${options.includePrerelease ? "-0" : ""}`;
		else if (isWildcard(fromPatch)) from = `>=${fromMajor}.${fromMinor}.0${options.includePrerelease ? "-0" : ""}`;
		else if (fromPrerelease) from = `>=${from}`;
		else from = `>=${from}${options.includePrerelease ? "-0" : ""}`;
		if (isWildcard(toMajor)) to = "";
		else if (isWildcard(toMinor)) to = `<${Number(toMajor) + 1}.0.0-0`;
		else if (isWildcard(toPatch)) to = `<${toMajor}.${Number(toMinor) + 1}.0-0`;
		else if (toPrerelease) to = `<=${toMajor}.${toMinor}.${toPatch}-${toPrerelease}`;
		else if (options.includePrerelease) to = `<${toMajor}.${toMinor}.${Number(toPatch) + 1}-0`;
		else to = `<=${to}`;
		return `${from} ${to}`.trim();
	});
}
function expandComparator(comparator, options) {
	return replaceXRanges(replaceTildes(replaceCarets(comparator.replace(BUILD_SAFE, ""), options), options), options).trim().replace(STAR, "");
}
function parseSimpleRange(input, options) {
	let parts = replaceHyphenRange(input.replace(BUILD_STRIP, ""), options).replace(COMPARATOR_TRIM, "$1$2$3").replace(TILDE_TRIM, "$1~").replace(CARET_TRIM, "$1^").split(" ").map((part) => expandComparator(part, options)).join(" ").split(/\s+/).map((part) => part.trim().replace(options.includePrerelease ? GTE_ZERO_PRERELEASE : GTE_ZERO, ""));
	if (options.loose) parts = parts.filter((part) => LOOSE_COMPARATOR.test(part));
	const unique = /* @__PURE__ */ new Map();
	for (const comparator of parts.map((part) => parseComparator(part, options))) {
		if (comparator.value === "<0.0.0-0") return [comparator];
		unique.set(comparator.value, comparator);
	}
	if (unique.size > 1) unique.delete("");
	return [...unique.values()];
}
function parseRange(range, options = {}) {
	if (typeof range !== "string") return range;
	const parsedOptions = { ...options };
	const normalizedRange = range.trim().replaceAll(/\s+/g, " ");
	let sets = normalizedRange.split("||").map((part) => parseSimpleRange(part.trim(), parsedOptions)).filter((set) => set.length);
	if (!sets.length) throw new TypeError(`Range contains no valid comparator sets: ${normalizedRange}`);
	if (sets.length > 1) {
		const first = sets[0];
		sets = sets.filter((set) => set[0]?.value !== "<0.0.0-0");
		if (!sets.length) sets = [first];
		else if (sets.length > 1) {
			const any = sets.find((set) => set.length === 1 && set[0]?.value === "");
			if (any) sets = [any];
		}
	}
	return {
		options: parsedOptions,
		sets
	};
}
function tryParseRange(range, options = {}) {
	try {
		return parseRange(range, options);
	} catch {
		return null;
	}
}
function testParsedRange(range, version) {
	return range.sets.some((set) => testComparatorSet(set, version, range.options));
}
function testRangeVersion(range, version) {
	const parsed = tryParse(version, range.options);
	return parsed ? testParsedRange(range, parsed) : false;
}
function normalizeRange(range, options = {}) {
	const parsed = tryParseRange(range, options);
	return parsed ? formatRange(parsed) || "*" : null;
}
function satisfies(version, range, options = {}) {
	const parsed = tryParseRange(range, options);
	return parsed ? testRangeVersion(parsed, version) : false;
}
// packages/core/src/string-to-regex.ts
var regexLiteral = /^\/.+\/[AJUXgimsux]*$/;
var supportedFlags = /* @__PURE__ */ new Set("gimsuy");
/** Converts a regex literal or plain text matcher into a regular expression. */
var stringToRegex = (search) => {
	if (!regexLiteral.test(search)) return new RegExp(escapeStringRegexp(search), "g");
	const delimiter = search.lastIndexOf("/");
	const flags = [...new Set(search.slice(delimiter + 1))].filter((flag) => supportedFlags.has(flag)).join("");
	return new RegExp(search.slice(1, delimiter), flags);
};
// packages/core/src/config/parse-categories.ts
var withMigrationDocumentationLink = (message) => message;
var normalizeConventional = (conventional, logger) => {
	if (!conventional) return;
	if (conventional === true) return {
		types: [],
		scopes: [],
		breaking: void 0
	};
	if (Object.keys(conventional).length === 0) logger.warning("Use 'conventional: true' instead of 'conventional: {}' to match any conventional title.");
	return {
		types: [...conventional.types || [], ...conventional.type ? [conventional.type] : []],
		scopes: [...conventional.scopes || [], ...conventional.scope ? [conventional.scope] : []],
		breaking: conventional.breaking
	};
};
/**
* Parses all categories from the config, normalizing conditions and
* handling backward compatibility with deprecated fields.
*
* This function:
* - Normalizes a missing `type` to `changelog` to match schema defaults
* - Normalizes the `when` field to always be an array of conditions
* - Applies deprecated category-level `label`/`labels` shorthands to every
*   normalized `when` condition
* - Warns when deprecated compatibility fields are used
* - Preserves all other category fields as-is
*
* Accepts both fully-typed and partial category objects for flexibility.
*
* @param categories - Categories from the raw config
* @returns Array of fully parsed categories with normalized conditions
*/
function parseCategories(categories, deprecatedConfig, logger) {
	const parsedCategories = structuredClone(categories.categories).map((cat) => {
		const { labels, label, when: _when, "collapse-after": rawCollapseAfter, "semver-increment": rawSemverIncrement, exclusive: rawExclusive, title, ..._cat } = cat;
		const collapseAfter = rawCollapseAfter ?? categorySchemaDefaults["collapse-after"];
		const semverIncrement = rawSemverIncrement ?? categorySchemaDefaults["semver-increment"];
		const exclusive = rawExclusive ?? categorySchemaDefaults.exclusive;
		const deprecatedLabels = [...labels || [], ...label ? [label] : []];
		if (deprecatedLabels.length > 0) logger.warning(withMigrationDocumentationLink(`Use of deprecated 'categories[*].label' or 'categories[*].labels' field detected${title ? ` on category "${title}"` : ""}. Please migrate. This field will be removed in a future release. To migrate, move the labels into the category's 'when' condition.`));
		const parsedWhenConditions = (_when !== void 0 ? Array.isArray(_when) ? _when.length > 0 || deprecatedLabels.length === 0 ? _when : [{}] : [_when] : deprecatedLabels.length > 0 ? [{}] : []).map((condition) => {
			const { path, label, conventional, ..._cond } = condition;
			const normalizedConventional = normalizeConventional(conventional, logger);
			return {
				..._cond,
				"labels-mode": condition["labels-mode"] ?? changeConditionSchemaDefaults["labels-mode"],
				"paths-mode": condition["paths-mode"] ?? changeConditionSchemaDefaults["paths-mode"],
				paths: [...condition.paths || [], ...path ? [path] : []],
				labels: [
					...deprecatedLabels,
					...condition.labels || [],
					...label ? [label] : []
				],
				...normalizedConventional ? { conventional: normalizedConventional } : {}
			};
		}).filter((condition) => condition.paths.length > 0 || condition.labels.length > 0 || !!condition.conventional);
		const categoryType = _cat.type ?? categorySchemaDefaults.type;
		switch (categoryType) {
			case "changelog": return {
				type: "changelog",
				when: parsedWhenConditions,
				"collapse-after": collapseAfter,
				"semver-increment": semverIncrement,
				exclusive,
				title
			};
			case "version-resolver":
				if (title) logger.warning(`Title "${title}" ignored for category of type "${categoryType}"`);
				if (collapseAfter !== -1) logger.warning(`"collapse-after" "${collapseAfter}" ignored for category of type "${categoryType}"`);
				return {
					type: "version-resolver",
					when: parsedWhenConditions,
					"semver-increment": semverIncrement,
					exclusive
				};
			case "pre-exclude":
			case "pre-include":
				if (title) logger.warning(`Title "${title}" ignored for category of type "${categoryType}"`);
				if (collapseAfter !== -1) logger.warning(`"collapse-after" "${collapseAfter}" ignored for category of type "${categoryType}"`);
				if (exclusive) throw new Error(`"exclusive" can only be set on categories of type "changelog" or "version-resolver"; it cannot be used on category of type "${categoryType}".`);
				if (semverIncrement !== "patch") logger.warning(`"semver-increment" "${semverIncrement}" ignored for category of type "${categoryType}"`);
				return {
					type: categoryType,
					when: parsedWhenConditions
				};
			default: throw new Error(`Unsupported category type: ${String(categoryType)}`);
		}
	});
	if (deprecatedConfig["exclude-labels"] && deprecatedConfig["exclude-labels"].length > 0 || deprecatedConfig["exclude-paths"] && deprecatedConfig["exclude-paths"].length > 0) logger.warning(withMigrationDocumentationLink(`Use of deprecated 'exclude-labels' or 'exclude-paths' field detected. Please migrate. This field will be removed in a future release. To migrate, add the correspoding labels or paths to a 'type: "pre-exclude"' category.`));
	if (deprecatedConfig["exclude-labels"] && deprecatedConfig["exclude-labels"].length > 0 || deprecatedConfig["exclude-paths"] && deprecatedConfig["exclude-paths"].length > 0) {
		if (parsedCategories.findIndex((cat) => cat.type === "pre-exclude") !== -1) throw new Error("A 'pre-exclude' category already exists. Cannot migrate deprecated exclude-labels field. Please either remove the deprecated field or remove the existing 'pre-exclude' category to resolve this conflict.");
		parsedCategories.push({
			type: "pre-exclude",
			when: [{
				labels: deprecatedConfig["exclude-labels"] || [],
				"labels-mode": "any",
				paths: deprecatedConfig["exclude-paths"] || [],
				"paths-mode": "any"
			}]
		});
	}
	if (deprecatedConfig["include-labels"] && deprecatedConfig["include-labels"].length > 0 || deprecatedConfig["include-paths"] && deprecatedConfig["include-paths"].length > 0) {
		logger.warning(withMigrationDocumentationLink(`Use of deprecated 'include-labels' or 'include-paths' field detected. Please migrate. This field will be removed in a future release. To migrate, add the correspoding labels or paths to a 'type: "pre-include"' category.`));
		if (parsedCategories.findIndex((cat) => cat.type === "pre-include") !== -1) throw new Error("A 'pre-include' category already exists. Cannot migrate deprecated include-labels or include-paths fields. Please either remove the deprecated fields or remove the existing 'pre-include' category to resolve this conflict.");
		parsedCategories.push({
			type: "pre-include",
			when: [{
				labels: deprecatedConfig["include-labels"] || [],
				"labels-mode": "any",
				paths: deprecatedConfig["include-paths"] || [],
				"paths-mode": "any"
			}]
		});
	}
	if (deprecatedConfig["version-resolver"].default !== configSchemaDefaults["version-resolver"].default) {
		logger.warning(withMigrationDocumentationLink(`Use of deprecated 'version-resolver.default' field detected. Please migrate. This field will be removed in a future release. To migrate, either add 'semver-increment: "${deprecatedConfig["version-resolver"].default}"' to 'type: changelog' category with no 'when' condition (uncategorized changes), or move the default resolver to a new category with type 'version-resolver' and 'semver-increment' set to "${deprecatedConfig["version-resolver"].default}" - also without 'when' conditions.`));
		if (parsedCategories.findIndex((cat) => cat.type === "version-resolver" && cat.when.length === 0) !== -1) throw new Error("A 'version-resolver' category with no 'when' condition already exists. Cannot migrate deprecated 'version-resolver.default' field. Please either remove the deprecated field or remove the existing 'version-resolver' category to resolve this conflict.");
		parsedCategories.push({
			type: "version-resolver",
			"semver-increment": deprecatedConfig["version-resolver"].default,
			when: [],
			exclusive: false
		});
	}
	if (deprecatedConfig["version-resolver"].major.labels !== configSchemaDefaults["version-resolver"].major.labels && deprecatedConfig["version-resolver"].major.labels.length > 0) {
		logger.warning(withMigrationDocumentationLink(`Use of deprecated 'version-resolver.major.labels' field detected. Please migrate. This field will be removed in a future release. To migrate, either add 'semver-increment: "major"' to a pre-existing 'type: changelog' category, or move the labels from 'version-resolver.major.labels' to a new category with type 'version-resolver' and 'semver-increment' set to 'major'.`));
		parsedCategories.push({
			type: "version-resolver",
			"semver-increment": "major",
			when: [{
				labels: deprecatedConfig["version-resolver"].major.labels || [],
				"labels-mode": "any",
				paths: [],
				"paths-mode": "any"
			}],
			exclusive: false
		});
	}
	if (deprecatedConfig["version-resolver"].minor.labels !== configSchemaDefaults["version-resolver"].minor.labels && deprecatedConfig["version-resolver"].minor.labels.length > 0) {
		logger.warning(withMigrationDocumentationLink(`Use of deprecated 'version-resolver.minor.labels' field detected. Please migrate. This field will be removed in a future release. To migrate, either add 'semver-increment: "minor"' to a pre-existing 'type: changelog' category, or move the labels from 'version-resolver.minor.labels' to a new category with type 'version-resolver' and 'semver-increment' set to 'minor'.`));
		parsedCategories.push({
			type: "version-resolver",
			"semver-increment": "minor",
			when: [{
				labels: deprecatedConfig["version-resolver"].minor.labels || [],
				"labels-mode": "any",
				paths: [],
				"paths-mode": "any"
			}],
			exclusive: false
		});
	}
	if (deprecatedConfig["version-resolver"].patch.labels !== configSchemaDefaults["version-resolver"].patch.labels && deprecatedConfig["version-resolver"].patch.labels.length > 0) {
		logger.warning(withMigrationDocumentationLink(`Use of deprecated 'version-resolver.patch.labels' field detected. Please migrate. This field will be removed in a future release. To migrate, either add 'semver-increment: "patch"' to a pre-existing 'type: changelog' category, or move the labels from 'version-resolver.patch.labels' to a new category with type 'version-resolver' and 'semver-increment' set to 'patch'.`));
		parsedCategories.push({
			type: "version-resolver",
			"semver-increment": "patch",
			when: [{
				labels: deprecatedConfig["version-resolver"].patch.labels || [],
				"labels-mode": "any",
				paths: [],
				"paths-mode": "any"
			}],
			exclusive: false
		});
	}
	return parsedCategories;
}
// packages/core/src/config/parse-group-changes.ts
/** Capture group names that `renderTemplate` can expand as `$FIRST_<NAME>`/`$LAST_<NAME>`. */
var templatableName = /^[A-Za-z_]+$/;
/** Capture group names that build the grouping key: `group` and every `group_<name>`. */
var isGroupName = (name) => /^group(_|$)/i.test(name);
/**
* Converts the configured `group-changes` patterns into regular expressions and
* collects the capture group names their `title-template` can reference.
*
* Rules that cannot be used are dropped with a warning so that a single bad
* pattern never fails the whole release, matching how `replacers` are handled.
*/
var parseGroupChanges = (params) => {
	const { groupChanges, logger } = params;
	return groupChanges.flatMap((groupChange) => {
		let pattern;
		try {
			const converted = stringToRegex(groupChange.pattern);
			pattern = new RegExp(converted.source, converted.flags.replace(/[gy]/g, ""));
		} catch {
			logger.warning(`Bad group-changes pattern: '${groupChange.pattern}'`);
			return [];
		}
		const names = captureNamesOf(pattern);
		const groupNames = names.filter(isGroupName);
		if (groupNames.length === 0) {
			logger.warning(`The group-changes pattern '${groupChange.pattern}' must be a regular expression literal, such as '/\u2026/', with a 'group' capture group.`);
			return [];
		}
		const templatable = names.filter((name) => {
			if (templatableName.test(name)) return true;
			logger.warning(`The group-changes capture group '${name}' is not available in 'title-template'. Use letters and underscores only.`);
			return false;
		});
		return [{
			...groupChange,
			pattern,
			groupNames,
			captureNames: templatable.filter((name) => !isGroupName(name))
		}];
	});
};
/**
* Lists every named capture group of a pattern. Prefixing the source with an
* empty alternative makes the expression match an empty string, so the match
* reports all group names at once.
*/
var captureNamesOf = (pattern) => {
	try {
		const probe = new RegExp(`|${pattern.source}`, pattern.flags);
		return Object.keys(probe.exec("")?.groups ?? {});
	} catch {
		return [];
	}
};
// packages/core/src/config/merge-input-and-config.ts
var mergeInputAndConfig = (params) => {
	const { config: originalConfig, input, defaultCommitish, logger } = params;
	const { "exclude-labels": excludeLabels, "include-labels": includeLabels, "include-paths": includePaths, "exclude-paths": excludePaths, "version-resolver": versionResolver, ...config } = structuredClone(originalConfig);
	const deprecatedCategoryConfig = {
		"exclude-labels": excludeLabels,
		"include-labels": includeLabels,
		"include-paths": includePaths,
		"exclude-paths": excludePaths,
		"version-resolver": versionResolver
	};
	applyOverrides(config, input, logger);
	const commitish = config.commitish || defaultCommitish || "";
	const latest = config.latest ?? true;
	const prerelease = typeof config.prerelease !== "boolean" ? false : config.prerelease;
	const replacers = config.replacers.map((replacer) => {
		if (replacer.section !== void 0) return replacer;
		try {
			return {
				...replacer,
				search: stringToRegex(replacer.search)
			};
		} catch {
			logger.warning(`Bad replacer regex: '${replacer.search}'`);
			return false;
		}
	}).filter((replacer) => !!replacer);
	const categories = parseCategories(config, deprecatedCategoryConfig, logger);
	const groupChanges = parseGroupChanges({
		groupChanges: config["group-changes"],
		logger
	});
	const parsedConfig = {
		...config,
		commitish,
		latest,
		prerelease,
		replacers,
		categories,
		"group-changes": groupChanges
	};
	validateParsedConfig(parsedConfig);
	return parsedConfig;
};
var applyOverrides = (config, input, logger) => {
	applyStringOverride(config, input, "commitish", logger);
	applyStringOverride(config, input, "header", logger);
	applyStringOverride(config, input, "footer", logger);
	applyStringOverride(config, input, "prerelease-identifier", logger);
	applyBooleanOverride(config, input, "prerelease", logger);
	applyBooleanOverride(config, input, "include-pre-releases", logger);
	applyLatestOverride(config, input, logger);
	applyStringOverride(config, input, "filter-by-range", logger);
	applyReleaseModeOverrides(config, input, logger);
};
var applyLatestOverride = (config, input, logger) => {
	const inputValue = input.latest;
	if (inputValue === void 0) return;
	const configValue = config.latest;
	if (configValue !== void 0 && configValue !== inputValue) logger.info(`Input's latest "${inputValue}" overrides config's latest "${configValue}"`);
	config.latest = inputValue;
};
var applyReleaseModeOverrides = (config, input, logger) => {
	const hasInputPrerelease = typeof input.prerelease === "boolean";
	const hasInputPrereleaseIdentifier = !!input["prerelease-identifier"];
	if (config["prerelease-identifier"] && !config.prerelease && (!hasInputPrerelease || hasInputPrereleaseIdentifier)) {
		logger.warning(`You specified a 'prerelease-identifier' (${config["prerelease-identifier"]}), but 'prerelease' is set to false. Switching to true.`);
		config.prerelease = true;
	}
	if (config.prerelease) {
		if (config.latest === true) logger.warning("'prerelease' and 'latest' cannot be both true. Switch 'latest' to false - release will be a pre-release.");
		else if (config.latest === "legacy") logger.warning("'latest' cannot be 'legacy' when 'prerelease' is true. Switch 'latest' to false - release will be a pre-release.");
		config.latest = false;
	}
};
var applyBooleanOverride = (config, input, key, logger) => {
	const inputValue = input[key];
	if (typeof inputValue !== "boolean") return;
	const configValue = config[key];
	if (typeof configValue === "boolean" && configValue !== inputValue) logger.info(`Input's ${key} "${inputValue}" overrides config's ${key} "${configValue}"`);
	config[key] = inputValue;
};
var applyStringOverride = (config, input, key, logger) => {
	const inputValue = input[key];
	if (!inputValue) return;
	const configValue = config[key];
	if (configValue && configValue !== inputValue) logger.info(`Input's ${key} "${inputValue}" overrides config's ${key} "${configValue}"`);
	config[key] = inputValue;
};
var validateParsedConfig = (parsedConfig) => {
	if (!parsedConfig.commitish) throw new Error("'commitish' is required. Please set 'commitish' to a valid value. (defaults to the current ref, but it seems to be undefined in this context)");
	if (parsedConfig.categories.some((category) => category.type === "changelog" && !category.title)) throw new Error("Every 'type: \"changelog\"' category must define a non-empty 'title'.");
	if (parsedConfig.categories.filter((category) => category.type === "changelog" && category.when.length === 0).length > 1) throw new Error("Multiple 'type: \"changelog\"' categories detected with no 'when' condition. Only one such category is supported for uncategorized changes.");
	if (parsedConfig["filter-by-range"] && !normalizeRange(parsedConfig["filter-by-range"])) throw new Error(`'filter-by-range' value "${parsedConfig["filter-by-range"]}" could not be parsed as a valid semver range.`);
	for (const key of [
		"change-template",
		"pr-template",
		"commit-template"
	]) {
		const template = parsedConfig[key];
		if (!template) continue;
		const legacyVariables = [...template.matchAll(/\$(?:CATEGORY|TITLE|NUMBERS|NUMBER|AUTHORS|AUTHOR|AUTHOR_URL|BODY|URL|BASE_REF_NAME|HEAD_REF_NAME)\b/g)].map(([variable]) => variable);
		if (legacyVariables.length > 0) throw new Error(`'${key}' uses variables removed from change-entry templates: ${[...new Set(legacyVariables)].join(", ")}. Use the namespaced $CHANGE_* variables, plus $PR_* in 'pr-template' or $COMMIT_* in 'commit-template'.`);
	}
	const legacyNewContributorVariables = [...parsedConfig["new-contributor-template"].matchAll(/\$(?:NUMBER|URL)\b/g)].map(([variable]) => variable);
	if (legacyNewContributorVariables.length > 0) throw new Error(`'new-contributor-template' uses removed variables: ${[...new Set(legacyNewContributorVariables)].join(", ")}. Use $CHANGE_REFERENCE or $CHANGE_URL instead.`);
};
// packages/gh-actions/src/common/config/get-release-drafter-config.ts
/** Load and validate the standard Release Drafter configuration. */
var getReleaseDrafterConfig = async (configName, currentContext, token) => {
	const { config, contexts } = await composeConfigGet(configName, currentContext, token);
	contexts.forEach(({ filepath, ref, repo, scheme }) => {
		const remotePath = `${repo.owner}/${repo.repo}/${filepath}${ref ? `@${ref}` : ""}`;
		const location = scheme === "file" ? `locally from "${filepath}"` : `from "${remotePath}"${ref ? "" : " on the default branch"}`;
		info(`Config fetched ${location}.`);
	});
	const result = configSchema.safeParse(config);
	if (!result.success) throw new ConfigError(`Invalid Release Drafter config composed from ${contexts.map(describeConfigTarget).join(", ")}:\n${prettifyError(result.error)}`, contexts, void 0, { cause: result.error });
	return result.data;
};
export { changeForCategory as C, splitCommitMessage as D, commitAuthors as E, changeDate as S, commitAuthorKey as T, filterChangesByPreCategories as _, COERCE as a, matchesCategoryCondition as b, PRERELEASE_LOOSE as c, formatFullVersion as d, parse as f, evaluateCategories as g, commonConfigSchema as h, satisfies as i, compareIdentifiers as l, tryParse as m, mergeInputAndConfig as n, COERCE_FULL as o, safeRegex as p, normalizeRange as r, PRERELEASE as s, getReleaseDrafterConfig as t, formatComparableVersion as u, getChangelogCategories as v, changeTitle as w, needsPullRequestChangedFiles as x, getVersionResolverCategories as y };
