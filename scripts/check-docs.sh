#!/usr/bin/env bash
# Check markdown documents against the rules in docs/specs/markdown-check.md.
# Usage: check-docs.sh <file>...
# Silent and exit 0 when every file is clean; one FAIL line per problem otherwise.
set -u
fail=0
[ $# -gt 0 ] || { echo "usage: check-docs.sh <file>..." >&2; exit 2; }

# An anchor counts only outside a fenced block, the same rule the plan side
# applies; a task that links an anchor quoted in a fence has no real target.
# The fence state machine mirrors prose() below; change both together.
has_anchor() { # <file> <id>
  awk -v want="$2" '
    { line = $0; sub(/^ {0,3}/, "", line)
      if (match(line, /^(`{3,}|~{3,})/)) {
        ch = substr(line, 1, 1); w = RLENGTH; rest = substr(line, RLENGTH + 1)
        if (fence == "") { fence = ch; fw = w; next }
        else if (ch == fence && w >= fw && rest ~ /^[ \t]*$/) { fence = "" }
        next }
      if (fence != "") next
      if (line == "<a id=\"" want "\"></a>") found = 1 }
    END { exit !found }' "$1"
}

for f in "$@"; do
  if [ ! -f "$f" ]; then
    echo "FAIL $f:0: not a markdown file (pass file paths, not directories)"
    fail=1
    continue
  fi
  case "$f" in *.md|*.MD) ;; *)
    echo "FAIL $f:0: not a markdown file"
    fail=1
    continue
    ;;
  esac
  fl=$(printf '%s' "$f" | tr '[:upper:]' '[:lower:]')
  tpl=0
  case "$fl" in */templates/*.md) tpl=1 ;; esac
  # frontmatter is a docs/ convention; a README at the project root has none.
  # A shipped template keeps one, because it is a document being written.
  indocs=0
  case "$fl" in */docs/*|docs/*) indocs=1 ;; esac
  [ "$tpl" = 1 ] && indocs=1
  # an imported document is machine-extracted: its first line names the source,
  # so the one-H1 rules cannot apply to it
  imp=0
  case "$fl" in */docs/imports/*.md|docs/imports/*.md) imp=1 ;; esac

  # 1. frontmatter opens on line 1 and closes by line 10
  fmend=0
  if [ "$indocs" = 0 ]; then
    :
  elif [ "$(head -1 "$f")" != "---" ]; then
    echo "FAIL $f:1: no frontmatter"
    fail=1
  else
    close=$(sed -n '2,10p' "$f" | grep -nxF -- '---' | head -1 | cut -d: -f1)
    if [ -z "$close" ]; then
      echo "FAIL $f:1: frontmatter not closed by '---'"
      fail=1
    else
      fmend=$((close+1))
    fi
  fi

  # 2. title present; updated is YYYY-MM-DD (a template keeps the literal placeholder)
  if [ "$indocs" = 1 ]; then
    [ -n "$(awk -v e="$fmend" 'NR<=e && /^title:[ ]*[^ ]/{print; exit}' "$f")" ] ||
      { echo "FAIL $f:1: empty or missing title"; fail=1; }
    awk -v e="$fmend" -v tpl="$tpl" '
      NR <= e && (/^updated: [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]$/ ||
                  (tpl && /^updated: YYYY-MM-DD$/)) { ok = 1 }
      END { exit !ok }' "$f" ||
      { echo "FAIL $f:1: updated is not YYYY-MM-DD"; fail=1; }
  fi

  # CommonMark: a fence may be indented up to three spaces, so whether a line is
  # prose depends on that indent. Strip it once here; every rule below reads the
  # same prose, and a rule can no longer disagree with another about a fence.
  # An unclosed fence is reported as a marker record, so it is detected once too.
  prose() { # <frontmatter-end> <file>; prints "<line number>\t<text>"
    awk -v fm="$1" '
      NR <= fm { next }
      { line = $0; sub(/^ {0,3}/, "", line)
        if (match(line, /^(`{3,}|~{3,})/)) {
          ch = substr(line, 1, 1); w = RLENGTH; rest = substr(line, RLENGTH + 1)
          if (fence == "") { fence = ch; fw = w; opened = 1; print NR "\t__FENCE__" }
          else if (ch == fence && w >= fw && rest ~ /^[ \t]*$/) { fence = ""; opened = 0 }
          next }
        if (fence != "") next
        print NR "\t" line }
      END { if (opened) print NR "\t__UNCLOSED_FENCE__" }' "$2"; }

  # 3-6. one H1 first, no empty heading, no empty section, fences balanced
  body=$(prose "$fmend" "$f" | awk -F'\t' -v f="$f" -v fm="$fmend" -v imp="$imp" '
    function bad(n, msg) { printf "FAIL %s:%d: %s\n", f, n, msg }
    { n = $1; line = substr($0, index($0, "\t") + 1)
      if (line == "__UNCLOSED_FENCE__") { bad(n, "unclosed code fence"); next }
      if (line !~ /[^ \t]/) next
      if (!first) { first = n; firstline = line }
      if (line ~ /^#+[ \t]*$/) { bad(n, "heading with no text"); pend = ""; next }
      if (line ~ /^# /) { h1 += 1; pend = ""; next }   # the title section is the whole document
      if (line ~ /^#/) {
        if (pend != "") bad(n, "empty section under " pend " (line " pendline ")")
        pend = line; pendline = n
      } else pend = ""
    }
    END {
      if (pend != "") bad(pendline, "empty section under " pend)
      if (!imp) {
        if (h1 != 1) bad(first, "expected one H1, found " h1)
        else if (fm > 0 && firstline !~ /^# /) bad(first, "first body line is not the H1")
      }
    }' )
  [ -z "$body" ] || { printf '%s\n' "$body"; fail=1; }

  # 7. internal links resolve, relative to the document
  links=$(prose "$fmend" "$f" | awk -F'\t' '
    { n = $1; line = substr($0, index($0, "\t") + 1)
      gsub(/`[^`]*`/, "", line)
      while (match(line, /\]\([^)]*\)/)) {
        print n "\t" substr(line, RSTART + 2, RLENGTH - 3)
        line = substr(line, RSTART + RLENGTH)
      } }')
  while IFS=$'\t' read -r line target; do
    [ -n "${target:-}" ] || continue
    target=${target%%\"*}; target=${target%" "}; target=${target%%#*}
    case "$target" in ''|http://*|https://*|mailto:*|\#*) continue ;; esac
    # a template link names a path with <placeholders>; there is nothing to resolve
    case "$target" in *'<'*) continue ;; esac
    # shortcut: percent-encoded paths are not decoded, upgrade if a link uses %20
    [ -e "$(dirname "$f")/$target" ] ||
      { echo "FAIL $f:$line: link target not found: $target"; fail=1; }
  done <<< "$links"

  # 8. a table row is a table only when the row under it is a valid separator row;
  #    otherwise the pipes render as one paragraph of text.
  tables=$(prose "$fmend" "$f" | awk -F'\t' -v f="$f" '
    function bad(n, msg) { printf "FAIL %s:%d: %s\n", f, n, msg }
    function sep(line,   n, i, cells, c) {
      sub(/^\|/, "", line); sub(/\|[ \t]*$/, "", line)
      if (line ~ /^[ \t]*$/) return 0
      n = split(line, cells, "|")
      for (i = 1; i <= n; i++) {
        c = cells[i]; gsub(/^[ \t]+|[ \t]+$/, "", c)
        if (c !~ /^:?-+:?$/) return 0
      }
      return 1 }
    { n = $1; line = substr($0, index($0, "\t") + 1)
      if (line ~ /^\|/) {
        if (head == 0) { head = n; next }
        if (head > 0) {
          if (!sep(line)) bad(head, "table has no valid separator row, so it renders as text")
          head = -1
        }
        next
      }
      head = 0
    }' )
  [ -z "$tables" ] || { printf '%s\n' "$tables"; fail=1; }

  # 9. headings required by document type
  type=""
  case "$fl" in
    */docs/project.md|docs/project.md) type=project ;;
    */docs/specs/*.md|docs/specs/*.md) type=spec ;;
    */docs/adr/*.md|docs/adr/*.md) type=adr ;;
    */docs/tasks/*.md|docs/tasks/*.md) type=task ;;
    */docs/plans/*.md|docs/plans/*.md) type=plan ;;
    */docs/imports/*.md|docs/imports/*.md) type=import ;;
    */docs/constraints.md|docs/constraints.md) type=constraints ;;
    */docs/ideas/*.md|docs/ideas/*.md) type=idea ;;
    */templates/project.md) type=project ;;
    */templates/spec.md) type=spec ;;
    */templates/adr.md) type=adr ;;
    */templates/task.md) type=task ;;
    */templates/idea.md) type=idea ;;
    */templates/constraints.md) type=constraints ;;
  esac

  hasspec=0
  if [ "$type" = plan ]; then
    awk -v e="$fmend" 'NR <= e && /^spec:[ \t]+[^ \t]/{ ok = 1 } END { exit !ok }' "$f" &&
      hasspec=1
  fi

  case "$type" in
    project) need="Run & verify|Module map|Features|Decisions|Next" ;;
    spec) need="Problem|Use cases|Acceptance criteria|Out of scope" ;;
    adr) need="Context|Decision|Rejected options|Consequences" ;;
    task) need="Checkpoint" ;;
    idea) need="Problem|Options considered|Chosen direction|Riskiest assumption|Cheapest test" ;;
    constraints) need="Quality bar|Never|When a check is red" ;;
    plan)
      [ "$hasspec" = 1 ] &&
        need="Goal|Architecture|Tech Stack|Spec|Global Constraints|Review Focus|File Structure" ||
        need=""
      ;;
    *) need="" ;;
  esac
  # required headings must be real headings: outside frontmatter and outside fences,
  # so a heading quoted in a code block cannot satisfy the rule
  heads=$(prose "$fmend" "$f" | awk -F'\t' '
    { line = substr($0, index($0, "\t") + 1); if (line ~ /^#/) print line }')
  while IFS= read -r h; do
    [ -n "$h" ] || continue
    printf '%s\n' "$heads" | awk -v h="## $h" '
      { if ($0 == h || (index($0, h) == 1 && substr($0, length(h) + 1, 1) == " ")) ok = 1 }
      END { exit !ok }' ||
      { echo "FAIL $f:1: missing heading '## $h'"; fail=1; }
  done <<< "$(printf '%s' "$need" | tr '|' '\n')"
  case "$type" in
    task)
      grep -qE '^Stopped at:' "$f" || { echo "FAIL $f:1: missing 'Stopped at:'"; fail=1; }
      grep -qE '^[[:space:]]*(>[[:space:]]*)*[-*+][[:space:]]+\[[ xX]\]' "$f" || { echo "FAIL $f:1: no task checkbox"; fail=1; }
      awk -v e="$fmend" 'NR<=e && /^spec:/{ok=1} END{exit !ok}' "$f" ||
        { echo "FAIL $f:1: no spec: in frontmatter"; fail=1; }
      prose "$fmend" "$f" | awk -F'\t' -v f="$f" '
        function report(n, msg) { printf "FAIL %s:%d: %s\n", f, n, msg; problem = 1 }
        # A label counts whatever wraps it: list, quote, number, emphasis, heading.
        # Strip to a fixed point, so an outer wrapper cannot hide an inner one.
        # This normalizer is copied in the Detail and plan rules below; change all
        # three together, or one rule will read a wrapper the others miss.
        function clean(s,  t, prev) {
          t = s; sub(/^[ \t]*/, "", t)
          while (1) {
            prev = t
            sub(/^[ \t]*/, "", t)
            sub(/^>[ \t]*/, "", t)
            sub(/^[-*+][ \t]+/, "", t)
            sub(/^[0-9]+[.)][ \t]+/, "", t)
            sub(/^#+[ \t]*/, "", t)
            sub(/^(\*\*|__|\*|_)/, "", t)
            sub(/(\*\*|__|\*|_)[ \t]*$/, "", t)
            if (t == prev) break
          }
          gsub(/\*\*|__/, "", t)
          return t }
        # the same strip without the number and heading markers: a numbered step
        # keeps its number, and a checkpoint must still look like a heading.
        function unwrap(s,  u, prev) {
          u = s; sub(/^[ \t]*/, "", u)
          while (1) {
            prev = u
            sub(/^[ \t]*/, "", u)
            sub(/^>[ \t]*/, "", u)
            sub(/^[-*+][ \t]+/, "", u)
            sub(/^(\*\*|__|\*|_)/, "", u)
            sub(/(\*\*|__|\*|_)[ \t]*$/, "", u)
            if (u == prev) break
          }
          gsub(/\*\*|__/, "", u)
          return u }
        { n = $1; line = substr($0, index($0, "\t") + 1)
          t = tolower(clean(line))
          if (line == "__FENCE__" || line == "__UNCLOSED_FENCE__" ||
              line ~ /^[ \t]*(`{3,}|~{3,})/)
            report(n, "task carries a code fence")
          else if (t ~ /^steps?[*_ \t]*:/ || t ~ /^steps?[*_ \t]*$/ ||
                   t ~ /^steps?[ \t]*-?[ \t]*[*_]*[0-9]+[*_]*[ \t]*:?([ \t]|$)/ ||
                   unwrap(line) ~ /^[0-9]+[.)][ \t]+[^ \t]/)
            report(n, "task carries a plan step")
          else if (t ~ /^interfaces[*_ \t]*:/)
            report(n, "task repeats a plan field: Interfaces") }
        END { exit problem ? 1 : 0 }' || fail=1
      planpath=$(awk -v e="$fmend" 'NR<=e && /^plan:/{sub(/^plan:[ \t]*/,""); sub(/[ \t]+$/,""); print; exit}' "$f")
      # a shipped template names a plan with <placeholders>: nothing to resolve,
      # and the real file is written from it with concrete values.
      placeholder=0
      if [ "$tpl" = 1 ]; then
        case "$planpath" in *'<'*) placeholder=1 ;; esac
      fi
      if [ -n "$planpath" ] && [ "$placeholder" = 0 ]; then
        planrel=$planpath
        while [ "${planrel#./}" != "$planrel" ]; do planrel=${planrel#./}; done
        case "$planpath" in
          /*) plantarget="$planpath" ;;
          *) plantarget="$(dirname "$f")/$planpath" ;;
        esac
        [ -f "$plantarget" ] || { echo "FAIL $f:1: plan target not found: $planpath"; fail=1; }
        if [ -f "$plantarget" ]; then
          sed -n '1,10p' "$plantarget" | grep -qE '^spec:[ \t]+[^ \t]' ||
            { echo "FAIL $f:1: plan target has no spec: in frontmatter"; fail=1; }
        fi
        grep -qiE '^[ \t]*(>[ \t]*)*([-*+][ \t]+)?[*_]*detail[*_]*[ \t]*:' "$f" ||
          { echo "FAIL $f:1: task has plan: but no Detail: link"; fail=1; }
        prose "$fmend" "$f" | awk -F'\t' -v f="$f" -v planrel="$planrel" '
          function report(n, msg) { printf "FAIL %s:%d: %s\n", f, n, msg; problem = 1 }
          function clean(s,  t, prev) {
            t = s; sub(/^[ \t]*/, "", t)
            while (1) {
              prev = t
              sub(/^[ \t]*/, "", t)
              sub(/^>[ \t]*/, "", t)
              sub(/^[-*+][ \t]+/, "", t)
              sub(/^[0-9]+[.)][ \t]+/, "", t)
              sub(/^#+[ \t]*/, "", t)
              sub(/^(\*\*|__|\*|_)/, "", t)
              sub(/(\*\*|__|\*|_)[ \t]*$/, "", t)
              if (t == prev) break
            }
            gsub(/\*\*|__/, "", t)
            return t }
          { n = $1; line = substr($0, index($0, "\t") + 1)
            if (line ~ /^[ \t]*(>[ \t]*)*[-*+][ \t]+\[[ xX]\][ \t]+/) {
              e = line; sub(/^[ \t]*(>[ \t]*)*[-*+][ \t]+\[[ xX]\][ \t]+/, "", e)
              while (e ~ /^(\*\*|__|\*|_)/) sub(/^(\*\*|__|\*|_)/, "", e)
              if (e ~ /^T[0-9]+/) {
                if (cur != "" && !seen[cur]) report(curline, "task T" cur " has no Detail: link")
                cur = e; sub(/^T/, "", cur); sub(/[^0-9].*/, "", cur)
                seen[cur] = 0; curline = n; next
              }
            }
            if (tolower(clean(line)) ~ /^detail[*_]*[ \t]*:/) {
              if (cur == "") { report(n, "Detail: outside a task"); next }
              if (seen[cur]) report(n, "task T" cur " has more than one Detail: link")
              seen[cur] = 1
              # the tail is read from the raw line: clean() drops emphasis markers
              # everywhere, which would also drop a `__` inside a plan path.
              tgt = line; sub(/^[ \t]*/, "", tgt)
              while (1) {
                pv = tgt
                sub(/^[ \t]*/, "", tgt); sub(/^>[ \t]*/, "", tgt)
                sub(/^[-*+][ \t]+/, "", tgt); sub(/^(\*\*|__|\*|_)/, "", tgt)
                if (tgt == pv) break
              }
              sub(/^[A-Za-z]+[*_]*[ \t]*:[ \t]*/, "", tgt)
              if (match(tgt, /\[[^]]*\]\([^)]*\)/)) {
                whole = substr(tgt, RSTART, RLENGTH)
                label = whole; sub(/\].*/, "", label); sub(/^\[/, "", label)
                if (label != "T" cur)
                  report(n, "Detail: label is " (label == "" ? "missing" : label) ", expected T" cur)
                tgt = whole; sub(/^\[[^]]*\]\(/, "", tgt); sub(/\)$/, "", tgt)
                sub(/[ \t].*/, "", tgt)
                sub(/^\.\//, "", tgt)
                file = tgt; sub(/#.*/, "", file)
                frag = tgt
                if (frag ~ /#/) sub(/^[^#]*#/, "", frag); else frag = ""
                if (file != planrel) report(n, "Detail: points at another plan: " file)
                want = "task-" cur
                if (frag != want)
                  report(n, "Detail: anchor is " (frag == "" ? "missing" : frag) ", expected " want)
              } else report(n, "Detail: has no link")
            }
          }
          END {
            if (cur != "" && !seen[cur]) report(curline, "task T" cur " has no Detail: link")
            exit problem ? 1 : 0
          }' || fail=1
        if [ -f "$plantarget" ]; then
          for n in $(prose "$fmend" "$f" | awk -F'\t' '{ if ($2 ~ /^[ \t]*(>[ \t]*)*[-*+][ \t]+\[[ xX]\][ \t]+/) { s=$2; sub(/^[ \t]*(>[ \t]*)*[-*+][ \t]+\[[ xX]\][ \t]+/,"",s); while (s ~ /^(\*\*|__|\*|_)/) sub(/^(\*\*|__|\*|_)/,"",s); if (s ~ /^T[0-9]+/) { sub(/^T/,"",s); sub(/[^0-9].*/,"",s); print s } } }'); do
            has_anchor "$plantarget" "task-$n" ||
              { echo "FAIL $f:1: plan has no anchor task-$n"; fail=1; }
          done
        fi
      elif [ "$placeholder" = 1 ]; then
        :
      elif awk -v e="$fmend" 'NR<=e && /^plan:/{ok=1} END{exit !ok}' "$f"; then
        echo "FAIL $f:1: plan: has no value"; fail=1
      elif grep -qiE '^[ \t]*(>[ \t]*)*([-*+][ \t]+)?[*_]*detail[*_]*[ \t]*:' "$f"; then
        echo "FAIL $f:1: Detail: without plan: in frontmatter"; fail=1
      fi
      ;;
    plan)
      base=$(basename "$f")
      printf '%s\n' "$base" | grep -qE '^[0-9]{4}-[0-9]{2}-[0-9]{2}_[a-z0-9-]+\.md$' ||
        { echo "FAIL $f:1: plan filename is not YYYY-MM-DD_desc.md"; fail=1; }
      if [ "$hasspec" = 1 ]; then
        prose "$fmend" "$f" | awk -F'\t' -v f="$f" '
          function report(n, msg) { printf "FAIL %s:%d: %s\n", f, n, msg; problem = 1 }
          { n = $1; line = substr($0, index($0, "\t") + 1)
            # "immediately before" means the next line, so a blank line between
            # the anchor and its heading breaks the pair.
            if (line !~ /[^ \t]/) {
              if (pending != "") { report(pendingline, "anchor task-" pending " has no task heading"); pending = "" }
              next
            }
            if (line ~ /^<a id="task-[0-9]+"><\/a>$/) {
              id = line; sub(/^<a id="task-/, "", id); sub(/"><\/a>$/, "", id)
              if (pending != "") {
                if (pending == id) report(n, "duplicate anchor task-" id)
                else report(n, "anchor task-" pending " has no task heading")
              }
              pending = id; pendingline = n; next
            }
            if (line ~ /^### Task [0-9]+:/) {
              ok = 1
              h = line; sub(/^### Task /, "", h); sub(/:.*/, "", h)
              headcount++
              if (h != headcount) report(n, "task heading is out of order")
              if (pending == "") report(n, "task heading has no anchor")
              else if (pending != h) report(n, "anchor task-" pending " precedes task " h)
              pending = ""; next
            }
            if (pending != "") { report(pendingline, "anchor task-" pending " has no task heading"); pending = "" }
          }
          END {
            if (pending != "") report(pendingline, "anchor task-" pending " has no task heading")
            if (!ok) report(1, "plan has no ### Task N: section")
            exit problem ? 1 : 0
          }' || fail=1
        prose "$fmend" "$f" | awk -F'\t' -v f="$f" '
          function report(n, msg) { printf "FAIL %s:%d: %s\n", f, n, msg; problem = 1 }
          function clean(s,  t, prev) {
            t = s; sub(/^[ \t]*/, "", t)
            while (1) {
              prev = t
              sub(/^[ \t]*/, "", t)
              sub(/^>[ \t]*/, "", t)
              sub(/^[-*+][ \t]+/, "", t)
              sub(/^[0-9]+[.)][ \t]+/, "", t)
              sub(/^#+[ \t]*/, "", t)
              sub(/^(\*\*|__|\*|_)/, "", t)
              sub(/(\*\*|__|\*|_)[ \t]*$/, "", t)
              if (t == prev) break
            }
            gsub(/\*\*|__/, "", t)
            return t }
          # wrappers without the heading marker: a checkpoint is a heading, and
          # bare prose that opens with the word is not one
          function unwrap(s,  u, prev) {
            u = s; sub(/^[ \t]*/, "", u)
            while (1) {
              prev = u
              sub(/^[ \t]*/, "", u)
              sub(/^>[ \t]*/, "", u)
              sub(/^[-*+][ \t]+/, "", u)
              sub(/^(\*\*|__|\*|_)/, "", u)
              sub(/(\*\*|__|\*|_)[ \t]*$/, "", u)
              if (u == prev) break
            }
            gsub(/\*\*|__/, "", u)
            return u }
          { n = $1; line = substr($0, index($0, "\t") + 1)
            t = clean(line)
            if (t ~ /^\[[ xX]\]([ \t]|$)/)
              report(n, "plan carries a task checkbox")
            else {
              # the label is the text before the first colon, read without any
              # emphasis marker inside it: "Done *means*:" is the same field.
              lab = ""; llab = ""
              if (match(t, /^[^:]*:/)) {
                lab = substr(t, 1, RLENGTH - 1)
                gsub(/[*_]/, "", lab); gsub(/[ \t]+/, " ", lab)
                sub(/^ /, "", lab); sub(/ $/, "", lab)
                llab = tolower(lab)
              }
              if (llab ~ /^(done means|touches|depends on|stopped at|files|checkpoint)$/)
                report(n, "plan repeats a task field: " lab)
              else if (tolower(unwrap(line)) ~ /^#+[ \t]+[*_]*checkpoint[*_]*([ \t:]|$)/)
                report(n, "plan carries a task checkpoint")
            }
          }
          END { exit problem ? 1 : 0 }' || fail=1
      fi
      ;;
    import)
      awk -v e="$fmend" 'NR<=e && /^trust: external$/{ok=1} END{exit !ok}' "$f" ||
        { echo "FAIL $f:1: no 'trust: external' in frontmatter"; fail=1; }
      ;;
  esac
done

exit "$fail"
