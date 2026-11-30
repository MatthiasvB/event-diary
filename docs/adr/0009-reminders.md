# 9. A reminder is a planned event, and reaches the phone through a calendar feed

## Context

The diary recorded only what had happened. Some care has a natural next step with a date.
An orchid put into its rest period, cool and dry, has to come back after six weeks. Nothing
in the app could say so. The feature has to fit every kind of diary, not only plants.

The service is socket-activated and exits when idle. It can't wake up on a date to send a
notification.

## Decision

A reminder is a planned event: objects, an event type, a due date and a note. `reminders`
holds the type, date and note. `due_time` is NULL for a reminder due on a day, or the time
of day it is due at. Times are local wall-clock time. The form resolves spans like `1mo 3d`
against the user's clock and sends the result, so the server never needs the user's time
zone. `reminder_objects` links each object, the same way
`event_objects` does for events. A trigger deletes a reminder once its last object is gone.

Completing a reminder records its event. The event form opens prefilled from the reminder,
and saving it removes the saved objects from the reminder in the same transaction. A
reminder for several objects stays for the ones not yet recorded. Discarding it on an
object's page removes only that object. Moving its date moves it for all of its objects.

A reminder exists only while it is open. There is no state column for done or discarded.
The history is the recorded event.

Planned rows in `events` were rejected. Every query of events, the property history, the
unit ledger and the overview would have to leave them out, and a planned property change
would count as the current value.

`reminders.type_id` has no `ON DELETE` action. Merging types in maintenance re-points
reminders, and deleting a type or category deletes its reminders. The delete confirmation
counts them. A forgotten case fails on the foreign key instead of losing reminders.

Reminders are shown in the app: due and upcoming ones on the start page, and the planned
ones on each object's page. To reach the phone without a background process, each user can
create a calendar feed per diary. `calendar_feeds` in the registry keeps the SHA-256 hash of
a random token, like sessions and invites. `/calendar/<token>.ics` answers without a
session, so calendar apps can poll it. A reminder due on a day is an all-day event with an
alarm at the feed's `alarm_time` (09:00 by default), which each user sets for their own feed.
A reminder with a time is an event at that time in the calendar's time zone, with its alarm
then. The calendar app polls on its own schedule and raises the alarm itself.

The feed checks the user's membership on every request, so removing a member ends their
feed at once. Creating a feed again replaces the old token. A feed is the user's own, not a
change to the diary, so viewers may create one. `hooks.server.ts` exempts the route
`/[diary]/calendar` from the rule that refuses viewers' POSTs.

## Consequences

- A new reminder reaches the phone at the calendar app's next poll. That is minutes to a day,
  depending on the app.
- Anyone with a feed's address can read the reminders' types, object names and notes until
  it is renewed or ended.
- Each poll starts the service briefly through socket activation.
- Recurring intervals ("every 14 days") are not reminders. They can be derived from the last
  event of a type later, without stored rows.
