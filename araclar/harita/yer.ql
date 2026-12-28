[out:json][timeout:90][bbox:39.78,32.52,40.04,32.98];
(
  node["place"~"^(suburb|quarter|neighbourhood|town|city)$"];
  way["natural"="water"]["name"];
  relation["natural"="water"]["name"];
  way["leisure"="park"]["name"](if:length()>2200);
  way["railway"~"^(subway|light_rail)$"];
);
out tags geom;
