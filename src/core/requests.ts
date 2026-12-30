/**
 * The Curator's Request: one a day, the same for every visitor, chosen by the
 * local calendar date from this bundled list of 365.
 */

const SEEKS = `
something that has outlived its purpose
an object that is always in the wrong room
something kept for its box
an object nobody remembers buying
something that was meant to be temporary
the oldest thing in the kitchen
an object that has been repaired at least once
something that only works if held a certain way
an object that arrived as a gift and stayed out of politeness
something that has never been used for its intended purpose
an object that lives on the floor
something that belongs to a set, shown alone
the last one of something
an object that is waiting to be returned
something with a cord too short for its task
an object that has been to more than one home
something found at the bottom of a bag
an object that is saved for a special occasion
something that makes a sound when it should not
the object nearest to the door
something that holds other things
an object that has faded on one side
something borrowed
an object with a lid that belongs to something else
something that has been replaced but not removed
an object kept purely out of guilt
something from the drawer that has no name
an object that is used every morning
something that is used once a year
an object that has lost a part and carried on
something that came free with something else
an object that was once the newest thing in the house
something bought on the way home from somewhere better
an object that everyone in the household steps over
something that is smaller than it looked in the picture
an object that is larger than it has any need to be
something stored on top of a cupboard
an object that has been meaning to be fixed
something with instructions nobody has read
an object that is cleaned more often than it is used
something that is used more often than it is cleaned
the object most recently set down
something round
an object with a handle
something that opens
an object that does not open, though it appears to
something that reflects
an object with a visible dent
something made mostly of wood
an object made mostly of glass
something soft
an object that is heavier than it looks
something that folds
an object that has been folded wrong
something that stacks
an object that leans
something that hangs
an object that rolls away when placed on a table
something with a switch
an object with a dial
something with a hinge
an object held together by tape
an object that is at least partly transparent
something striped
an object that is entirely one colour
something yellow
an object that was white once
something that has acquired a patina
an object with a visible seam
something from under the sink
an object from the back of a shelf
something from a coat pocket
an object from the car
something from the windowsill
an object from the bathroom cabinet
something from the hallway
an object from beside the bed
something that lives outdoors
an object that should live outdoors and does not
something from the highest shelf in the house
an object from the lowest drawer
something kept near the front door for emergencies
an object from the room that guests are not shown
something from the desk
an object found behind a larger object
something that has been in the same spot for over a season
an object from the laundry
something from the fridge door
an object that was left behind by a visitor
something in a pair
an object that has lost its pair
something that keeps time
an object that has stopped keeping time
something that gives light
an object that gives heat
something that keeps things cold
an object that keeps things together
something that keeps things apart
an object that measures
something that cuts
an object that pours
something that contains liquid at this moment
an object that once contained something better
something that carries
an object that is carried daily
something that protects another object
an object that is itself protected by a cover
something that charges
an object that needs charging and knows it
something that is plugged in but not in use
an object with a battery compartment
something that can be worn
an object worn only indoors
something worn thin
an object that has shrunk
something that no longer fits
an object that has taken the shape of its owner's use
something that has been mended with thread
an object with a button
something with a zip that sticks
an object with a pocket
something written by hand
an object with writing nobody can now read
something printed
an object that was once a present for a child
something a child has outgrown
an object that is played with
something that is part of a game
an object that makes music, or could
something that has been read more than once
an object that holds a place in a book
something meant to be thrown away, and kept
an object kept in case it is needed
something that turned out to be needed
an object bought in an emergency
something bought in a moment of optimism
an object connected with exercise
something connected with sleep
an object connected with the morning
something connected with rain
an object connected with winter
something connected with summer
an object connected with a hobby that has ended
something connected with a hobby that is about to begin
an object connected with cleaning
something connected with cooking for one
an object connected with cooking for many
something connected with tea or coffee
an object used at breakfast
something used only at night
an object that is used standing up
something that is used lying down
an object that is used without thinking
something that requires two hands
an object that requires two people
something that is shared by the whole household
an object that is the subject of a long dispute
something that has a nickname
an object that is always running out
something of which there are far too many
an object of which there is exactly one
something that is bought again and again
an object that has never needed replacing
something handed down
an object that will one day be handed down, wanted or not
something older than its owner
an object that is new this month
something still in its wrapping
an object whose wrapping has become part of it
something with a label still attached
an object that has been labelled by hand
something with a sticker that will not come off
an object that carries a price nobody would pay now
something from a shop that no longer exists
an object from another country
something from a holiday
an object from a celebration
something left over from a party
an object left over from a project
something left over from a previous tenant
an object that marks the passing of time
something that records a height, a date or a score
an object that is displayed
something that is hidden
an object that is hidden badly
something that is kept in a tin
an object that is kept in a jar
something that is kept in a bowl by the door
an object that is kept in a bag of other bags
something that lives in a basket
an object that hangs from a hook
something on a chain or a ring
an object attached to a wall
something attached to another thing by a magnet
an object that stands on a table
something that sits on the arm of a chair
an object balanced on something else
something that is always falling over
an object that is never where it was left
something that is always exactly where it was left
an object that is stored inside a different object
something that is stored upside down
an object that is one of many identical ones
something that is nearly empty
an object that is completely full
something that is half used
an object that has been used up and kept
something that has dried out
an object that has melted slightly
something that has rusted
an object that has been polished
something that has been painted over
an object that has been drawn on
something that has been chewed
an object that has been sat on
something that has been dropped and survived
an object that did not survive, shown as it now is
something chipped
an object that is cracked and still in service
something scratched
an object that has been stained by its work
something bent
an object that has been straightened
something tangled
an object that has been wound neatly
something knotted
an object that is frayed at one end
something sharp
an object that has gone blunt
something sticky
an object that is smooth from handling
something rough
an object that is cold to the touch
something warm from recent use
an object that has a smell of its own
something that rattles
an object that squeaks
something that clicks
an object that hums
something that is silent and ought not to be
an object that blinks
something that glows
an object that casts a good shadow
something best seen from above
an object best seen from the side
something that looks like a face
an object that looks like a different object
something that looks expensive
an object that looks cheap and is not
something that looks older than it is
an object that looks unfinished
something that looks as though it is waiting
an object that looks tired
something that looks pleased with itself
an object that looks out of place
something that matches nothing else in the room
an object that matches everything else in the room
something chosen for its colour
an object chosen in a hurry
something chosen by someone else
an object that was a compromise
something that was a mistake
an object that was a triumph
something that was assembled at home
an object that has screws left over
something that was made by hand
an object that was made by someone in the household
something that was made at school
an object that was grown
something that is still growing
an object that holds a plant
something that holds water
an object that holds a flame
something that holds a door
an object that holds paper
something that holds a hot thing
an object that holds a wet thing
something that holds a memory, according to its owner
an object that holds nothing and is kept anyway
something that sharpens
an object that cleans other objects
something that dries
an object that stirs
something that opens other things
an object that closes other things
something that fastens
an object that clips
something that sticks one thing to another
an object that covers
something that wraps
an object that lifts
something that scoops
an object that spreads
something that strains
an object that grinds
something that squeezes
an object that sprays
something that wipes
an object that sweeps
something that rings
an object that points
something that counts
an object that weighs
something that locks
an object that fits a lock nobody can now find
something that connects two other things
an object that adapts one thing to another
something that extends
an object that retracts
something that inflates
an object that has deflated
something that floats
an object that sinks
something that bounces
an object that spins
something that snaps shut
an object that winds
something that unrolls
something that tears off
an object that is refilled
something that is thrown away weekly
an object that is washed daily
something that is put away every evening
an object that is taken out every morning
something that is checked before leaving the house
an object that is looked for more than it is used
something that is used by the youngest member of the household
an object that is used by the oldest member of the household
something that is used by the animal of the house
an object that belongs to the household as a whole
something that belongs to nobody
an object whose owner is disputed
something that is on loan from a neighbour
an object that is owed to a friend
something that was won
an object that was found in the street
something that was inherited
an object that was bought second-hand
something that was bought in bulk
an object that was bought to replace an identical one
something that was a souvenir
an object that came through the post
something that came with the house
an object that will be left behind when the household moves
something that would be saved first
an object that would not be missed
something that is essential
an object that is entirely decorative
something that is both useful and ugly
an object that is beautiful by accident
something ordinary, shown without comment
an object that has a twin elsewhere in the house
something that represents the kitchen
an object that represents the bathroom
something that represents the hallway
an object that represents the bedroom
something that represents the garden, the balcony or the window box
an object that represents the working day
something that represents the weekend
an object that represents the season
something that represents the household at its best
an object that represents the household as it is
something that completes the collection
an object that the collection has so far overlooked
something that the museum did not know it needed
`
  .trim()
  .split('\n');

export const REQUEST_COUNT = 365;

/** All 365 requests, in order. */
export const CURATOR_REQUESTS: readonly string[] = SEEKS.map(
  (seeks) => `The museum seeks ${seeks}.`,
);

const MS_PER_DAY = 86_400_000;

/**
 * The index is the number of whole calendar days since 1 January 2026, modulo
 * the list length. Only the local year, month and day are read, so every
 * visitor sees the same request on the same calendar date, and no request
 * appears on two neighbouring days (including across a leap day).
 */
export function requestIndexForDate(date: Date): number {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
  const epoch = Date.UTC(2026, 0, 1) / MS_PER_DAY;
  const length = CURATOR_REQUESTS.length;
  return (((day - epoch) % length) + length) % length;
}

export function requestForDate(date: Date): string {
  const request = CURATOR_REQUESTS[requestIndexForDate(date)];
  if (request === undefined) throw new Error('The request list is empty.');
  return request;
}

/** The date key stored on an object acquired for a request (YYYY-MM-DD, local). */
export function requestDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The hour, local time, at which the day's request arrives: the evening, when people are home with their things. */
export const REQUEST_NOTICE_HOUR = 18;

export interface RequestNotice {
  /** YYYY-MM-DD, also the notice's identifier, so a repeat schedule replaces rather than duplicates. */
  dateKey: string;
  date: Date;
  text: string;
}

/**
 * The request notices for the coming `days`, at REQUEST_NOTICE_HOUR. Today's is left out once
 * the hour has passed or today's request has been answered.
 */
export function upcomingRequestNotices(
  now: Date,
  fulfilledToday: boolean,
  days = 7,
): RequestNotice[] {
  const notices: RequestNotice[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    date.setHours(REQUEST_NOTICE_HOUR, 0, 0, 0);
    if (offset === 0 && (fulfilledToday || date <= now)) continue;
    notices.push({ dateKey: requestDateKey(date), date, text: requestForDate(date) });
  }
  return notices;
}
