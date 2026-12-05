# Operations status tag overflow

Operations timeline rows now consume the published Design Core 0.13.7 TagList
without copying its fitting, popup, focus or chip implementation. Coordinator
status stays first, followed by current GitHub status and the attention category;
semantic tones and icons retain the previous state distinctions. The dropdown
is a sibling of the disclosure button and cannot accidentally open the operation.
The existing accessible row name retains its title, reason and status context.

The public entry is prebundled in the app, browser tests and Storybook. No shared
package source, manifest range or visual baseline changes. A fixture helper keeps
the existing Operations story within its file budget and checks the category in
its measured inline row or the all-tags popup, excluding inert measurement probes.

Before the change, the exact Operations browser targets pass 7 cases and the
Operations story family passes 19 cases, with zero failures. The added narrow
regression initially identifies one width-allocation failure; after adjusting the
host layout it passes alongside all 7 existing browser cases. It verifies the
public component, complete tag order, no nested button, no accidental expansion,
popup closing/focus return and automatic restoration of inline tags when widened.
The first story run finds 14 failures (row visible-label accessibility and one
old inline-only category expectation); explicit visible whitespace repairs the
accessible-name boundary and the category assertion now exercises real overflow.
No accessibility rule, assertion threshold or provider authority is weakened.

Full repository and exact-head hosted release evidence is recorded by the final
PR gates; production acceptance follows its immutable-image deployment.
