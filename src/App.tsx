import { useEffect, useState, useRef } from "react";
import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type CountryData = {
  name: string;
  flag: string;
};

type LeaderboardEntry = {
  name: string;
  flag: string;
  rating: number;
};

export default function App() {
  const [geoData, setGeoData] = useState<any>(null);
  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(null);
  const selectedLayerRef = useRef<any>(null);
  const [loading, setLoading] = useState(false);
  const [fullScreenLoader, setFullScreenLoader] = useState(true);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboard, setLeaderboard] = useState<{ highest: LeaderboardEntry[]; lowest: LeaderboardEntry[] }>({
    highest: [],
    lowest: [],
  });

  const BASE_URL = import.meta.env.VITE_BASE_URL || "http://localhost:3000";

  const colors = [
    "bg-red-500 hover:bg-red-600",
    "bg-orange-500 hover:bg-orange-600",
    "bg-orange-400 hover:bg-orange-500",
    "bg-amber-400 hover:bg-amber-500",
    "bg-yellow-400 hover:bg-yellow-500",
    "bg-lime-400 hover:bg-lime-500",
    "bg-lime-500 hover:bg-lime-600",
    "bg-green-400 hover:bg-green-500",
    "bg-green-500 hover:bg-green-600",
    "bg-green-600 hover:bg-green-700",
  ];

  const ratingColors: Record<number, string> = {
    1: "#ef4444",
    2: "#f97316",
    3: "#fb923c",
    4: "#fbbf24",
    5: "#facc15",
    6: "#a3e635",
    7: "#84cc16",
    8: "#4ade80",
    9: "#22c55e",
    10: "#16a34a",
  };

  const nameAliases: Record<string, string> = {
    "United States of America": "United States",
    "Democratic Republic of the Congo": "DR Congo",
    "Republic of Serbia": "Serbia",
    "Czech Republic": "Czechia",
    "Russian Federation": "Russia",
    "Syrian Arab Republic": "Syria",
    "Islamic Republic of Iran": "Iran",
    "Republic of Korea": "South Korea",
    "Democratic People's Republic of Korea": "North Korea",
    "Lao People's Democratic Republic": "Laos",
    "Socialist Republic of Vietnam": "Vietnam",
    "Union of Myanmar": "Myanmar",
    "Republic of the Union of Myanmar": "Myanmar",
    "Brunei Darussalam": "Brunei",
    "Republic of Moldova": "Moldova",
    "The former Yugoslav Republic of Macedonia": "North Macedonia",
    "Republic of North Macedonia": "North Macedonia",
    "Bosnia and Herz.": "Bosnia and Herzegovina",
    "Republic of Bosnia and Herzegovina": "Bosnia and Herzegovina",
    "Slovak Republic": "Slovakia",
    "Republic of Belarus": "Belarus",
    "Libyan Arab Jamahiriya": "Libya",
    "State of Libya": "Libya",
    "Federal Republic of Somalia": "Somalia",
    "United Republic of Tanzania": "Tanzania",
    "Republic of Côte d'Ivoire": "Ivory Coast",
    "Côte d'Ivoire": "Ivory Coast",
    "Republic of Cabo Verde": "Cape Verde",
    "Cabo Verde": "Cape Verde",
    "Kingdom of Eswatini": "Eswatini",
    "Swaziland": "Eswatini",
    "Kingdom of Lesotho": "Lesotho",
    "São Tomé and Príncipe": "Sao Tome and Principe",
    "Republic of Guinea-Bissau": "Guinea-Bissau",
    "Timor-Leste": "East Timor",
    "Republic of Timor-Leste": "East Timor",
    "Micronesia (Federated States of)": "Micronesia",
    "Bolivia (Plurinational State of)": "Bolivia",
    "Venezuela (Bolivarian Republic of)": "Venezuela",
    "Trinidad and Tobago": "Trinidad and Tobago",
    "Antigua and Barbuda": "Antigua and Barbuda",
    "Saint Kitts and Nevis": "St. Kitts and Nevis",
    "Saint Lucia": "St. Lucia",
    "Saint Vincent and the Grenadines": "St. Vincent and the Grenadines",
    "W. Sahara": "Western Sahara",
    "Dem. Rep. Korea": "North Korea",
    "Korea, Rep.": "South Korea",
    "Korea, Dem. Rep.": "North Korea",
    "Egypt, Arab Rep.": "Egypt",
    "Yemen, Rep.": "Yemen",
    "Iran, Islamic Rep.": "Iran",
    "Gambia, The": "Gambia",
    "Bahamas, The": "Bahamas",
  };

  const normalizeName = (raw: string) => nameAliases[raw] ?? raw;

  const [countryRatings, setCountryRatings] = useState<Record<string, { rating: number; voteCount: number }>>({});
  const [sortedEntries, setSortedEntries] = useState<{ name: string; rating: number }[]>([]);
  const [userRatings, setUserRatings] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem("userRatings");
    return saved ? JSON.parse(saved) : {};
  });

  useEffect(() => {
    const fetchData = async () => {
      setFullScreenLoader(true);
      try {
        const [geoRes, ratingsRes] = await Promise.all([
          fetch("/countries.geojson"),
          fetch(BASE_URL + "/api/ratings"),
        ]);

        const [geoJson, ratingsData] = await Promise.all([geoRes.json(), ratingsRes.json()]);

        setGeoData(geoJson);
        setCountryRatings(ratingsData.ratings);
      } catch (err) {
        console.error(err);
      } finally {
        setFullScreenLoader(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    const entries = Object.entries(countryRatings)
      .filter(([, data]) => data.voteCount >= 10)
      .map(([name, data]) => ({
        name,
        rating: data.rating,
        flag: "",
      }));

    const filtered = Object.entries(countryRatings)
      .filter(([, data]) => data.voteCount >= 10)
      .map(([name, data]) => ({ name, rating: data.rating }))
      .sort((a, b) => b.rating - a.rating);

    setSortedEntries(filtered);

    if (entries.length === 0) return;

    const sorted = [...entries].sort((a, b) => b.rating - a.rating);
    const highest = sorted.slice(0, 5);
    const lowest = [...entries].sort((a, b) => a.rating - b.rating).slice(0, 5);

    const fetchFlags = async (list: typeof highest) => {
      return Promise.all(
        list.map(async (entry) => {
          try {
            const res = await fetch(
              `https://restcountries.com/v3.1/name/${encodeURIComponent(entry.name)}?fullText=true`
            );
            const data = await res.json();
            return { ...entry, flag: data[0]?.flags?.png || "" };
          } catch {
            return { ...entry, flag: "" };
          }
        })
      );
    };

    Promise.all([fetchFlags(highest), fetchFlags(lowest)]).then(([h, l]) => {
      setLeaderboard({ highest: h, lowest: l });
    });
  }, [countryRatings]);

  return (
    <div style={{ height: "100vh", width: "100%", position: "relative" }}>
      {fullScreenLoader && (
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center z-[2000]">
          <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      <MapContainer
        center={[20, 0]}
        zoom={2}
        minZoom={2}
        maxZoom={5}
        maxBounds={[[-90, -180], [90, 180]]}
        maxBoundsViscosity={1.0}
        style={{ height: "100vh", width: "100%" }}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {geoData && (
          <GeoJSON
            // key={JSON.stringify(countryRatings)}
            data={geoData}
            onEachFeature={(feature, layer: any) => {
              const name = normalizeName(feature.properties.name);
              const rating = Math.round(countryRatings[name]?.rating);
              const fillColor = rating != null ? ratingColors[rating] : "#3388ff";

              layer.setStyle({
                fillColor,
                fillOpacity: rating != null ? 0.7 : 0.2,
                weight: 1,
                color: "#555",
              });

              layer.on({
                click: async () => {
                  setLoading(true);
                  const bounds = layer.getBounds();

                  if (selectedLayerRef.current) {
                    const prevName = normalizeName(selectedLayerRef.current.feature?.properties?.name);
                    const prevRating = Math.round(countryRatings[prevName]?.rating);
                    selectedLayerRef.current.setStyle({
                      fillColor: prevRating != null ? ratingColors[prevRating] : "#3388ff",
                      fillOpacity: prevRating != null ? 0.7 : 0.2,
                    });
                  }

                  layer.setStyle({ fillOpacity: 0.4 });
                  selectedLayerRef.current = layer;

                  const map = layer._map;
                  map.fitBounds(bounds, { padding: [20, 20], maxZoom: 5 });

                  try {
                    setLoading(true);
                    let res;
                    if (name === 'Congo') {
                      res = await fetch(
                        `https://restcountries.com/v3.1/name/${encodeURIComponent(name)}`
                      );
                    } else {
                      res = await fetch(
                        `https://restcountries.com/v3.1/name/${encodeURIComponent(name)}?fullText=true`
                      );
                    }
                    const data = await res.json();
                    const countryInfo = data[0];
                    setSelectedCountry({
                      name: countryInfo.name.common,
                      flag: countryInfo.flags.png,
                    });
                  } catch (err) {
                    console.error("Country data fetch error:", err);
                    setSelectedCountry({ name, flag: "" });
                  }
                  setLoading(false);
                },
              });
            }}
          />
        )}
      </MapContainer>

      {loading ? (
        <div className="w-12 h-12 border-4 border-white-500 border-t-transparent rounded-full animate-spin mx-auto z-[1000] absolute top-10 right-10" />
      ) : (
        <></>
      )}

      {selectedCountry && (
        <div className="absolute top-5 right-5 z-[1000] w-72 bg-slate-200 rounded-2xl p-5 shadow-2xl">
          {loading ? (
            <div className="w-12 h-12 border-4 border-white-500 border-t-transparent rounded-full animate-spin mx-auto" />
          ) : (
            <>
              <button
                className="absolute top-3 right-3 text-gray-500 hover:text-black text-xl font-bold"
                onClick={() => {
                  if (selectedLayerRef.current) {
                    const prevName = normalizeName(selectedLayerRef.current.feature?.properties?.name);
                    const prevRating = Math.round(countryRatings[prevName]?.rating);
                    selectedLayerRef.current.setStyle({
                      fillColor: prevRating != null ? ratingColors[prevRating] : "#3388ff",
                      fillOpacity: prevRating != null ? 0.7 : 0.2,
                    });
                    selectedLayerRef.current = null;
                  }
                  setSelectedCountry(null);
                }}
              >
                ×
              </button>

              <div className="flex items-center gap-3 mb-4">
                {selectedCountry.flag && (
                  <img src={selectedCountry.flag} alt={selectedCountry.name} className="w-20 h-13 rounded-lg" />
                )}
                <span className="text-2xl font-bold text-gray-900">{selectedCountry.name}</span>
              </div>

              {loading ? (
                <div className="w-12 h-12 border-4 border-white-500 border-t-transparent rounded-full animate-spin mx-auto" />
              ) : countryRatings[selectedCountry.name] ? (
                <div
                  style={{ backgroundColor: ratingColors[Math.round(countryRatings[selectedCountry.name].rating)] }}
                  className="rounded-xl px-4 py-3 text-center mb-4"
                >
                  <p className="text-white text-sm font-medium mb-1">Current Rating</p>
                  <p className="text-white text-3xl font-extrabold">
                    {countryRatings[selectedCountry.name].rating}/10
                  </p>
                </div>
              ) : (
                <div className="rounded-xl px-4 py-3 text-center mb-4 bg-slate-500">
                  <p className="text-white text-sm font-medium mb-1">Current Rating</p>
                  <p className="text-white text-2xl font-extrabold">No Rating Yet</p>
                </div>
              )}

              <p className="text-xs text-gray-400 font-medium mb-2">Your Vote</p>

              {userRatings[selectedCountry.name] ? (
                <div
                  style={{ backgroundColor: ratingColors[userRatings[selectedCountry.name]] }}
                  className="rounded-xl px-4 py-3 text-center mb-4"
                >
                  <p className="text-white text-3xl font-extrabold">{userRatings[selectedCountry.name]}/10</p>
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <button
                      key={n}
                      className={`aspect-square rounded-full text-base font-semibold text-white transition-colors ${colors[n - 1]}`}
                      onClick={async () => {
                        setUserRatings((prev) => ({ ...prev, [selectedCountry.name]: n }));
                        localStorage.setItem(
                          "userRatings",
                          JSON.stringify({ ...userRatings, [selectedCountry.name]: n })
                        );

                        try {
                          setLoading(true);
                          const res = await fetch(BASE_URL + "/api/rate", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ country: selectedCountry.name, rating: n }),
                          });

                          if (res.status === 429) {
                            alert("Too many votes. Please wait a minute.");
                            return;
                          } else if (res.status === 403) {
                            alert("You have already voted for this country today.")
                            return;
                          }

                          const data = await res.json();
                          setCountryRatings((prev) => ({
                            ...prev,
                            [selectedCountry.name]: {
                              rating: data.average,
                              voteCount: (prev[selectedCountry.name]?.voteCount ?? 0) + 1
                            }
                          }));
                          if (selectedLayerRef.current) {
                            selectedLayerRef.current.setStyle({
                              fillColor: ratingColors[Math.round(data.average)],
                              fillOpacity: 0.4, // keep selected opacity
                            });
                          }
                        } catch (err) {
                          console.log(err);
                        } finally {
                          setLoading(false);
                        }
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}

              {countryRatings[selectedCountry.name] && (
                <div className="flex justify-between text-xs text-gray-500 font-medium px-1 mt-4">
                  <span>
                    {(() => {
                      const rank = sortedEntries.findIndex(e => e.name === selectedCountry.name);
                      return rank !== -1
                        ? `Rank #${rank + 1} of ${sortedEntries.length}`
                        : `Unranked (< 10 votes)`;
                    })()}
                  </span>
                  <span>{countryRatings[selectedCountry.name].voteCount} votes</span>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <button
        onClick={() => setShowLeaderboard((v) => !v)}
        className="absolute bottom-14 sm:bottom-6 left-6 z-[1000] w-14 h-14 rounded-2xl bg-white shadow-2xl flex items-center justify-center hover:scale-105 transition-transform"
        title="Leaderboard"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" className="w-7 h-7">
          <rect x="2" y="11" width="5" height="10" rx="1.5" fill="#f59e0b" />
          <rect x="9.5" y="6" width="5" height="15" rx="1.5" fill="#22c55e" />
          <rect x="17" y="14" width="5" height="7" rx="1.5" fill="#ef4444" />
          <path d="M4.5 11V8" stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M12 6V3" stroke="#22c55e" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M19.5 14V11" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>

      {showLeaderboard && (
        <div className="absolute bottom-24 left-6 z-[1000] w-72 bg-gray-100 rounded-2xl shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <span className="text-base font-bold text-gray-800">Leaderboard</span>
            <button
              onClick={() => setShowLeaderboard(false)}
              className="text-gray-400 hover:text-gray-700 text-xl font-bold leading-none"
            >
              ×
            </button>
          </div>

          <div className="mx-3 mb-2 rounded-xl overflow-hidden">
            <div className="bg-green-500 px-4 py-2">
              <p className="text-white text-sm font-bold text-center tracking-wide">Highest Rated</p>
            </div>
            <div className="bg-white divide-y divide-gray-100">
              {leaderboard.highest.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-3">No ratings yet</p>
              ) : (
                leaderboard.highest.map((entry, i) => (
                  <div key={entry.name} className="flex items-center gap-3 px-4 py-2">
                    <span className="text-gray-400 text-xs font-bold w-4">{i + 1}</span>
                    {entry.flag ? (
                      <img src={entry.flag} alt={entry.name} className="w-8 h-6 rounded object-cover" />
                    ) : (
                      <div className="w-8 h-6 bg-gray-200 rounded" />
                    )}
                    <span className="flex-1 text-gray-800 text-sm font-medium">{entry.name}</span>
                    <span
                      className="text-white text-xs font-bold px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: ratingColors[Math.round(entry.rating)] || "#22c55e" }}
                    >
                      {entry.rating}/10
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mx-3 mb-3 rounded-xl overflow-hidden">
            <div className="bg-red-600 px-4 py-2">
              <p className="text-white text-sm font-bold text-center tracking-wide">Lowest Rated</p>
            </div>
            <div className="bg-white divide-y divide-gray-100">
              {leaderboard.lowest.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-3">No ratings yet</p>
              ) : (
                leaderboard.lowest.map((entry, i) => (
                  <div key={entry.name} className="flex items-center gap-3 px-4 py-2">
                    <span className="text-gray-400 text-xs font-bold w-4">{i + 1}</span>
                    {entry.flag ? (
                      <img src={entry.flag} alt={entry.name} className="w-8 h-6 rounded object-cover" />
                    ) : (
                      <div className="w-8 h-6 bg-gray-200 rounded" />
                    )}
                    <span className="flex-1 text-gray-800 text-sm font-medium">{entry.name}</span>
                    <span
                      className="text-white text-xs font-bold px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: ratingColors[Math.round(entry.rating)] || "#ef4444" }}
                    >
                      {entry.rating}/10
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}