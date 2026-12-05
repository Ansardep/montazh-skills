# compose.sh BEFORE AFTER OUT [extra args]
B="$1"; A="$2"; O="$3"; shift 3
ffmpeg -v error -y -loop 1 -i media/layer_bg.png -i "$B" -i "$A" -loop 1 -i media/mb.png -loop 1 -i media/ma.png -loop 1 -i media/layer_fg.png -filter_complex "\
[1:v]scale=380:676:force_original_aspect_ratio=increase,crop=380:676,hue=s=0,eq=contrast=0.92:brightness=0.03,format=rgba[b0];[3:v]format=gray[mb];[b0][mb]alphamerge,rotate=-7*PI/180:c=none:ow=rotw(7*PI/180):oh=roth(7*PI/180)[b];\
[2:v]scale=540:960,format=rgba[a0];[4:v]format=gray[ma];[a0][ma]alphamerge[a];\
[0:v][b]overlay=x=234-w/2:y=1238-h/2:shortest=1[t1];[t1][a]overlay=470:860[t2];[t2][5:v]overlay=0:0,format=yuv420p[v]" -map "[v]" "$@" "$O"
