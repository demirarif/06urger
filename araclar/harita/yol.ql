[out:json][timeout:90][bbox:39.78,32.52,40.04,32.98];
(
  way["highway"~"^(motorway|trunk|primary|secondary)$"];
  way["highway"="tertiary"](39.84,32.62,39.98,32.92);
);
out tags geom;
