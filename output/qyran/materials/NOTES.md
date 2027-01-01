# QYRAN: THE LAST GUARDIAN - production notes

45 s, 9:16, Japanese dark fantasy anime. Finished and approved: scenes 1-4 (24 s). Scene 5 generated 1 January 2027, WAITING FOR THE USER'S REVIEW. Do not start scene 6 before approval.
Work one scene at a time; wait for the user's instruction before the next scene.

## Scene 4: result
- Canva video id VAHfbOOWNik, raw `kadr-04-raw.mp4`, finished with `fix04.py` (frames 14-157, glow from the first frame, push-in, grade).
- Known gaps: Zhetyrnak does not step back; Qyran's left wing stays mostly out of frame; chest feathers are still partly brown.

## Scene 4: recipe
- Tool: Canva create-video, production guide `generic`, engine `h3max`, 9:16, 6 s, 768p, audio mode none, no music.
- Do not name a preset style; the look is described in words and comes from the references.
- One shot, 0-6000 ms, action text at most 600 characters. Action, camera and rules: `../kadr-04-prompt.txt`.
- References (Canva media ids, files in `ref/`):
  - scene: MAHevd5P7Lc = 7_scene3_end.png (start frame, same as ../kadr-04-start.png)
  - detail: MAHevUmgbwo = 4_qyran_dene.png (golden eagle design)
  - detail: MAHevYUfR_s = 5_zheztyrnaq.png (Zhetyrnak design; robe closed at the neck)
- If an id no longer works, upload the file again.
- After generation: raw clip is 768x1344, about 6.58 s. Trim to 144 frames at 24 fps, crop to 756x1344, scale to 1080x1920.
- The user's updated brief (25 December) changed the camera to a slow push-in ending on both glowing eyes. Three-quarter face at the end so both eyes show.
- If the model barely pushes in (as in scene 3), add the push-in in post with the method in `fix03.py`.
- Check: the eagle keeps the statue's silhouette, wings only partly open, no flight, Ansar asleep, Zhetyrnak steps back once, camera really moves.

## Other Canva media ids
- MAHevG8JO4w Ansar's face, MAHevAJgRnk eagle head
- MAHevAk4OEE scene 1 still, MAHevc2v8kU scene 2 still, MAHevZcoC4k scene 3 still, MAHevTfttBs scene 2 end frame

## Decisions
- Ansar sleeps in his dark brown jacket; the statue is dark walnut with the golden eagle's exact shape.
- Scene 1 looks in from the door; scenes 2-4 look toward the door, so the statue is on the left.
- Scene 1 and 3 have no sound; scene 2 has quiet generated ambience. Even out at the audio stage.
- `anim01.py` made scene 1; `fix03.py` added scene 3's push-in and darker grade.

## Scene 5: result
- User approved scene 4 and ordered one version of scene 5. Prompt: `../kadr-05-prompt.txt`.
- Stills: MAHfbH3AFNs start frame, just before landing (`../kadr-05-start.png`); MAHfbFaOhm0 standing eagle, used as detail reference; MAHfbPRKx24 first attempt, not used.
- Canva video id VAHfbWMh6-Q, raw `kadr-05-raw.mp4`, finished with `fix05.py` (frames 0-143, stray table at the right edge removed, full width kept).
- Known gaps: the longest feather tips touch the frame edges; Zhetyrnak's neckline is slightly open; she leaves the doorway completely by the last frame, so scene 6 must bring her back or start from that.
