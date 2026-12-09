import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import Notice from "../components/Notice";
import { explainError } from "../lib/messages";

const SPACE_TYPE_LABELS = {
  STUDY_ROOM: "스터디룸",
  SEMINAR_ROOM: "세미나실",
  MEETING_ROOM: "회의실",
  CLASSROOM: "강의실",
  PC_LAB: "PC 실습실",
  MULTIMEDIA_ROOM: "멀티미디어실",
  SEAT: "열람 좌석",
};

// 제공받은 열람실 배치도를 기준으로 통로를 사이에 둔 좌석 블록을 구성한다.
// 각 블록의 좌석 수는 전체 좌석 수에 맞춰 자동으로 나눈다.
const READING_ROOM_LAYOUTS = {
  "로욜라|인벤툼 I": [2, 5, 1],
  "로욜라|인벤툼 II": [2, 4, 2],
  "K관|열람실": [2, 2, 2, 2, 2],
  "PA관|열람실": [3, 3, 3],
  "J관|일반열람실": [7, 7],
  "J관|노트북전용실": [2, 2, 2],
  "MA관|열람실": [3, 3],
};

const PA_SEAT_POSITIONS = (() => {
  const positions = {};
  const place = (row, column, numbers) =>
    numbers.forEach((number, index) => {
      positions[number] = { row, column: column + index };
    });

  // 노트북 전용석
  place(1, 1, [101, 100, 99]);
  place(1, 5, [98, 97, 96]);
  place(2, 1, [90, 91, 92]);
  place(2, 5, [93, 94, 95]);
  place(4, 1, [89, 88, 87]);
  place(4, 5, [86, 85, 84]);
  place(5, 1, [78, 79, 80]);
  place(5, 5, [81, 82, 83]);

  // 일반열람실
  place(8, 1, [72, 73, 74]);
  place(8, 5, [75, 76, 77]);
  place(9, 1, [71, 70, 69]);
  place(9, 5, [68, 67, 66]);
  place(9, 9, [65, 64]);
  place(10, 9, [62, 63]);

  place(12, 1, [48, 47, 46]);
  place(12, 5, [45, 44, 43]);
  place(12, 9, [61, 60]);
  place(13, 1, [37, 38, 39]);
  place(13, 5, [40, 41, 42]);
  place(13, 9, [58, 59]);

  place(16, 1, [36, 35, 34]);
  place(16, 5, [33, 32, 31]);
  place(16, 9, [57, 56]);
  place(17, 1, [25, 26, 27]);
  place(17, 5, [28, 29, 30]);
  place(17, 9, [54, 55]);

  place(20, 1, [24, 23, 22]);
  place(20, 5, [21, 20, 19]);
  place(21, 1, [13, 14, 15]);
  place(21, 5, [16, 17, 18]);

  place(24, 1, [12, 11, 10]);
  place(24, 5, [9, 8, 7]);
  place(24, 9, [49, 53, 52]);
  place(25, 1, [1, 2, 3]);
  place(25, 5, [4, 5, 6]);
  place(25, 9, [50, 51]);

  return positions;
})();

const K_SEAT_POSITIONS = (() => {
  const positions = {};
  const placeRow = (row, startColumn, numbers) =>
    numbers.forEach((number, index) => {
      positions[number] = { row, column: startColumn + index };
    });

  // 상단 6행: 310/279/278 ... 57부터 시작하는 12개 세로 좌석열
  for (let index = 0; index < 6; index += 1) {
    placeRow(index + 1, 1, [
      310 - index,
      279 + index,
      278 - index,
      241 + index,
      240 - index,
      195 + index,
      194 - index,
      149 + index,
      148 - index,
      103 + index,
      102 - index,
      57 + index,
    ]);
  }
  for (let index = 0; index < 3; index += 1) {
    placeRow(index + 7, 3, [
      272 - index,
      247 + index,
      234 - index,
      201 + index,
      188 - index,
      155 + index,
      142 - index,
      109 + index,
      96 - index,
      63 + index,
    ]);
  }

  // 311번은 305번과 304번의 높이 사이에 있는 독립 좌석이다.
  positions[311] = { row: 8, column: 1 };

  for (let index = 0; index < 4; index += 1) {
    placeRow(index + 10, 1, [
      304 - index,
      285 + index,
      269 - index,
      250 + index,
      231 - index,
      204 + index,
      185 - index,
      158 + index,
      139 - index,
      112 + index,
      93 - index,
      66 + index,
    ]);
  }
  for (let index = 0; index < 6; index += 1) {
    placeRow(index + 15, 1, [
      300 - index,
      289 + index,
      265 - index,
      254 + index,
      227 - index,
      208 + index,
      181 - index,
      162 + index,
      135 - index,
      116 + index,
      89 - index,
      70 + index,
    ]);
  }
  for (let index = 0; index < 4; index += 1) {
    placeRow(index + 22, 4, [
      221 - index,
      214 + index,
      175 - index,
      168 + index,
      129 - index,
      122 + index,
      83 - index,
      76 + index,
    ]);
  }

  return positions;
})();

const K_LAPTOP_SEAT_POSITIONS = (() => {
  const positions = {};
  const placeColumn = (column, numbers, startRow = 1) =>
    numbers.forEach((number, index) => {
      positions[number] = { row: startRow + index, column };
    });

  // 오른쪽 노트북 전용석: 1–18번 세로열과 그 왼쪽의 짝 좌석 블록
  placeColumn(4, Array.from({ length: 18 }, (_, index) => index + 1));
  placeColumn(3, Array.from({ length: 18 }, (_, index) => 36 - index));
  placeColumn(2, [56, 55, 54, 53, 52, 51], 2);
  placeColumn(1, [37, 38, 39, 40, 41, 42], 2);
  placeColumn(2, [50, 49, 48, 47], 12);
  placeColumn(1, [43, 44, 45, 46], 12);

  return positions;
})();

const J_GENERAL_SEAT_POSITIONS = (() => {
  const positions = {};
  const placeRow = (row, startColumn, numbers) =>
    numbers.forEach((number, index) => {
      positions[number] = { row, column: startColumn + index };
    });

  placeRow(1, 1, [14, 13, 12, 11, 10, 9, 8, 7]);
  placeRow(2, 1, [15, 16, 17, 18, 19, 20, 21, 22]);
  placeRow(1, 11, [6, 5, 4, 3, 2, 1]);
  placeRow(2, 11, [23, 24, 25, 26, 27, 28]);

  placeRow(4, 1, [43, 42, 41, 40, 39, 38, 37, 36, 35]);
  placeRow(5, 1, [44, 45, 46, 47, 48, 49, 50, 51, 52]);
  placeRow(4, 11, [34, 33, 32, 31, 30, 29]);
  placeRow(5, 11, [53, 54, 55, 56, 57, 58]);

  placeRow(7, 1, [73, 72, 71, 70, 69, 68, 67, 66, 65]);
  placeRow(8, 1, [74, 75, 76, 77, 78, 79, 80, 81, 82]);
  placeRow(7, 11, [64, 63, 62, 61, 60, 59]);
  placeRow(8, 11, [83, 84, 85, 86, 87, 88]);

  placeRow(10, 1, [102, 101, 100, 99, 98, 97, 96, 95]);
  placeRow(11, 1, [103, 104, 105, 106, 107, 108, 109, 110]);
  placeRow(10, 11, [94, 93, 92, 91, 90, 89]);
  placeRow(11, 11, [111, 112, 113, 114, 115, 116]);

  placeRow(13, 1, [130, 129, 128, 127, 126, 125, 124, 123, 122]);
  placeRow(14, 1, [131, 132, 133, 134, 135, 136, 137, 138, 139]);
  placeRow(13, 11, [121, 120, 119, 118, 117]);
  placeRow(14, 11, [140, 141, 142, 143, 144]);
  placeRow(16, 11, [148, 147, 146, 145]);
  placeRow(17, 11, [149, 150, 151, 152]);

  placeRow(20, 1, [164, 163, 162, 161, 160, 159, 158, 157, 156]);
  placeRow(21, 1, [165, 166, 167, 168, 169, 170, 171, 172, 173]);
  placeRow(20, 11, [155, 154, 153]);
  placeRow(21, 11, [174, 175, 176]);

  placeRow(23, 1, [185, 184, 183, 182, 181, 180, 179, 178, 177]);
  placeRow(24, 1, [186, 187, 188, 189, 190, 191, 192, 193, 194]);
  placeRow(26, 1, [200, 199, 198, 197, 196, 195, 207]);
  placeRow(27, 1, [201, 202, 203, 204, 205, 206]);

  return positions;
})();

const J_LAPTOP_SEAT_POSITIONS = (() => {
  const positions = {};
  const placePairRows = (startRow, startColumn, pairs) =>
    pairs.forEach((pair, index) => {
      positions[pair[0]] = { row: startRow + index, column: startColumn };
      positions[pair[1]] = { row: startRow + index, column: startColumn + 1 };
    });

  placePairRows(1, 1, [[1, 32], [2, 31], [3, 30], [4, 29], [5, 28], [6, 27], [7, 26], [8, 25]]);
  placePairRows(1, 4, [[33, 64], [34, 63], [35, 62], [36, 61], [37, 60], [38, 59], [39, 58], [40, 57]]);
  placePairRows(1, 7, [[65, 92], [66, 91], [67, 90], [68, 89], [69, 88], [70, 87]]);

  placePairRows(10, 1, [[9, 24], [10, 23], [11, 22], [12, 21], [13, 20], [14, 19], [15, 18], [16, 17]]);
  placePairRows(10, 4, [[41, 56], [42, 55], [43, 54], [44, 53], [45, 52], [46, 51], [47, 50], [48, 49]]);
  placePairRows(10, 7, [[71, 86], [72, 85], [73, 84], [74, 83], [75, 82], [76, 81], [77, 80], [78, 79]]);

  return positions;
})();

const MA_SEAT_POSITIONS = (() => {
  const positions = {};
  const placeRow = (row, startColumn, numbers) =>
    numbers.forEach((number, index) => {
      positions[number] = { row, column: startColumn + index };
    });

  // 일반열람실 5층
  placeRow(1, 1, [126, 125, 124]);
  placeRow(1, 5, [123, 122, 121]);
  placeRow(2, 1, [115, 116, 117]);
  placeRow(2, 5, [118, 119, 120]);
  placeRow(4, 1, [114, 113, 112]);
  placeRow(4, 5, [111, 110, 109]);
  placeRow(5, 1, [103, 104, 105]);
  placeRow(5, 5, [106, 107, 108]);
  placeRow(7, 1, [102, 101, 100]);
  placeRow(7, 5, [99, 98, 97]);
  placeRow(8, 1, [91, 92, 93]);
  placeRow(8, 5, [94, 95, 96]);
  for (let index = 0; index < 4; index += 1) {
    placeRow(index * 3 + 1, 11, [
      174 - index * 12,
      173 - index * 12,
      172 - index * 12,
      171 - index * 12,
      170 - index * 12,
      169 - index * 12,
    ]);
    placeRow(index * 3 + 2, 11, [
      163 - index * 12,
      164 - index * 12,
      165 - index * 12,
      166 - index * 12,
      167 - index * 12,
      168 - index * 12,
    ]);
  }

  // 일반열람실 4층과 오른쪽 노트북 전용석
  placeRow(15, 1, [84, 85, 86, 87, 88, 89, 90]);
  placeRow(18, 1, [83, 82, 81, 80, 79, 78, 77, 76, 75]);
  placeRow(19, 1, [66, 67, 68, 69, 70, 71, 72, 73, 74]);
  placeRow(21, 1, [65, 64, 63, 62, 61, 60, 59, 58, 57]);
  placeRow(22, 1, [48, 49, 50, 51, 52, 53, 54, 55, 56]);
  placeRow(24, 1, [47, 46, 45, 44, 43, 42, 41]);

  placeRow(15, 11, [40, 39, 38, 37, 36]);
  placeRow(16, 11, [31, 32, 33, 34, 35]);
  placeRow(18, 11, [30, 29, 28, 27, 26]);
  placeRow(19, 11, [21, 22, 23, 24, 25]);
  placeRow(21, 11, [20, 19, 18, 17, 16]);
  placeRow(22, 11, [11, 12, 13, 14, 15]);
  placeRow(24, 11, [10, 9, 8, 7, 6]);
  placeRow(25, 11, [1, 2, 3, 4, 5]);

  return positions;
})();

const LOYOLA_ONE_SEAT_POSITIONS = (() => {
  const positions = {};
  const placeRow = (row, column, numbers) => numbers.forEach((number, index) => { positions[number] = { row, column: column + index }; });

  [[29, 30], [28, 27], [25, 26], [24, 23], [21, 22], [20, 19], [17, 18], [16, 15], [13, 14], [12, 11], [9, 10], [8, 7], [5, 6], [4, 3], [1, 2]]
    .forEach((numbers, index) => placeRow(index + 1, 1, numbers));
  placeRow(1, 5, [31, 32, 33]);
  placeRow(3, 5, [39, 38, 37, 36, 35, 34]);
  placeRow(4, 5, [40, 41, 42, 43, 44, 45]);
  placeRow(6, 5, [48, 47, 46]);
  placeRow(7, 5, [49, 50, 51, 52]);
  placeRow(9, 5, [57, 56, 55, 54, 53]);
  placeRow(10, 5, [58, 59, 60, 61, 62]);
  placeRow(12, 5, [67, 66, 65, 64, 63]);
  placeRow(13, 5, [68, 69, 70, 71, 72]);
  placeRow(15, 5, [76, 75, 74, 73]);
  placeRow(16, 5, [77, 78, 79]);
  placeRow(18, 5, [85, 84, 83, 82, 81, 80]);
  placeRow(19, 5, [86, 87, 88, 89, 90, 91]);
  placeRow(21, 5, [94, 93, 92]);
  Array.from({ length: 19 }, (_, index) => 113 - index).forEach((number, index) => placeRow(index + 3, 13, [number]));
  return positions;
})();

const LOYOLA_TWO_SEAT_POSITIONS = (() => {
  const p = {};
  const row = (r, c, a) => a.forEach((n, i) => { p[n] = { row: r, column: c + i }; });
  row(1, 1, [5, 6, 7, 8]); row(1, 7, [9, 10, 11, 12]); row(1, 13, [101, 102]);
  row(4, 1, [47]); row(5, 1, [46]); row(6, 1, [45]); row(7, 1, [44]);
  row(4, 3, [39, 38]); row(5, 3, [40, 37]); row(6, 3, [41, 36]); row(7, 3, [42, 35]); row(8, 3, [43]);
  row(4, 7, [31, 30]); row(5, 7, [32, 29]); row(6, 7, [33, 28]); row(7, 7, [34, 27]); row(8, 8, [26]);
  row(4, 11, [22, 21]); row(5, 11, [23, 20]); row(6, 11, [24, 19]); row(7, 11, [25, 18]);
  row(4, 15, [13]); row(5, 15, [14]); row(6, 15, [15]); row(7, 15, [16]); row(8, 15, [17]);
  row(11, 1, [1]); row(12, 1, [2]); row(13, 1, [48]); row(14, 1, [49]); row(15, 1, [50]); row(16, 1, [51]); row(17, 1, [52]);
  row(11, 15, [3]); row(12, 15, [4]); row(13, 15, [87]); row(14, 15, [88]);
  row(11, 3, [59, 60]); row(12, 3, [58, 61]); row(13, 3, [57, 62]); row(14, 3, [56, 63]); row(15, 3, [55]); row(16, 3, [54]); row(17, 3, [53, 64]);
  row(11, 7, [69, 70]); row(12, 7, [68, 71]); row(13, 7, [67, 72]); row(14, 7, [66, 73]); row(15, 8, [74]); row(16, 8, [75]); row(17, 7, [65, 76]);
  row(11, 11, [81, 82]); row(12, 11, [80, 83]); row(13, 11, [79, 84]); row(14, 11, [78, 85]); row(17, 11, [77, 86]);
  row(19, 2, [100, 99, 98, 97, 96, 95, 94, 93, 92, 91, 90, 89]);
  return p;
})();

const iconProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true",
};

function PeopleIcon() {
  return (
    <svg {...iconProps} aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.4c1.8.8 3 2.6 3 5.6" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg {...iconProps} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function locationKey(space) {
  return `${space.building_name}|${space.location_detail}`;
}

function locationName(space) {
  return `${space.building_name} ${space.location_detail}`;
}

function seatNumber(space) {
  return Number(space.space_label.replace(/\D/g, ""));
}

function seatSections(spaces, location) {
  const columns = READING_ROOM_LAYOUTS[location] || [4, 4, 4];
  const totalColumns = columns.reduce((sum, count) => sum + count, 0);
  let start = 0;

  return columns.map((columnCount, index) => {
    const isLast = index === columns.length - 1;
    const count = isLast
      ? spaces.length - start
      : Math.round((spaces.length * columnCount) / totalColumns);
    const seats = spaces.slice(start, start + count);
    start += count;
    return { columnCount, seats };
  });
}

function SeatLink({ space, className = "seat-number-button", style }) {
  const isUnavailable = !space.is_currently_available;
  const label = `${locationName(space)} 좌석 ${seatNumber(space)}`;

  if (isUnavailable) {
    return (
      <button
        type="button"
        className={`${className} is-unavailable`}
        style={style}
        disabled
        aria-label={`${label}, 현재 이용 불가`}
        title="현재 사용 중인 좌석"
      >
        {seatNumber(space)}
      </button>
    );
  }

  return (
    <Link
      to={`/spaces/${space.id}`}
      className={className}
      style={style}
      aria-label={label}
    >
      {seatNumber(space)}
    </Link>
  );
}

function PaSeatPlan({ seats }) {
  const laptopSeats = seats.filter((space) => seatNumber(space) >= 78);
  const generalSeats = seats.filter((space) => seatNumber(space) < 78);

  return (
    <div className="pa-seat-plan" aria-label="PA관 열람실 좌석 배치">
      <section className="pa-laptop-seat-area" aria-label="노트북 전용석">
        <h3>노트북 전용석</h3>
        <div className="pa-laptop-seat-map">
          {laptopSeats.map((space) => {
            const position = PA_SEAT_POSITIONS[seatNumber(space)];
            return <SeatLink key={space.id} space={space} className="seat-number-button pa-seat-button" style={{ gridColumn: position.column, gridRow: position.row }} />;
          })}
        </div>
      </section>
      <section className="pa-general-seat-area" aria-label="일반열람실">
        <h3>일반열람실</h3>
        <div className="pa-seat-map">
          {generalSeats.map((space) => {
            const position = PA_SEAT_POSITIONS[seatNumber(space)];
            return <SeatLink key={space.id} space={space} className="seat-number-button pa-seat-button" style={{ gridColumn: position.column, gridRow: position.row - 7 }} />;
          })}
        </div>
      </section>
    </div>
  );
}

function KSeatPlan({ seats }) {
  const mainSeats = seats.filter((space) => seatNumber(space) > 56);
  const laptopSeats = seats.filter((space) => seatNumber(space) <= 56);

  return (
    <div className="k-seat-plan" aria-label="K관 열람실 좌석 배치">
      <div className="k-seat-layout">
        <div className="k-seat-map">
          {mainSeats.map((space) => {
            const position = K_SEAT_POSITIONS[seatNumber(space)];
            if (!position) return null;
            return (
              <SeatLink
                key={space.id}
                space={space}
                className="seat-number-button k-seat-button"
                style={{ gridColumn: position.column, gridRow: position.row }}
              />
            );
          })}
        </div>
        <section className="k-laptop-seat-area" aria-label="노트북 전용석">
          <h3>노트북 전용석</h3>
          <div className="k-laptop-seat-map">
            {laptopSeats.map((space) => {
              const position = K_LAPTOP_SEAT_POSITIONS[seatNumber(space)];
              if (!position) return null;
              return (
                <SeatLink
                  key={space.id}
                  space={space}
                  className="seat-number-button k-seat-button"
                  style={{ gridColumn: position.column, gridRow: position.row }}
                />
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

function JGeneralSeatPlan({ seats }) {
  return (
    <div className="j-seat-plan" aria-label="J관 일반열람실 좌석 배치">
      <div className="j-seat-map">
        {seats.map((space) => {
          const position = J_GENERAL_SEAT_POSITIONS[seatNumber(space)];
          if (!position) return null;
          return (
            <SeatLink
              key={space.id}
              space={space}
              className="seat-number-button j-seat-button"
              style={{ gridColumn: position.column, gridRow: position.row }}
            />
          );
        })}
      </div>
    </div>
  );
}

function JLaptopSeatPlan({ seats }) {
  return (
    <div className="j-laptop-seat-plan" aria-label="J관 노트북전용실 좌석 배치">
      <div className="j-laptop-seat-map">
        {seats.map((space) => {
          const position = J_LAPTOP_SEAT_POSITIONS[seatNumber(space)];
          if (!position) return null;
          return (
            <SeatLink
              key={space.id}
              space={space}
              className="seat-number-button j-laptop-seat-button"
              style={{ gridColumn: position.column, gridRow: position.row }}
            />
          );
        })}
      </div>
    </div>
  );
}

function MaSeatPlan({ seats }) {
  return (
    <div className="ma-seat-plan" aria-label="MA관 열람실 좌석 배치">
      <div className="ma-seat-map">
        <span className="ma-map-label ma-map-floor-five">일반열람실 5층</span>
        <span className="ma-map-label ma-map-floor-four">일반열람실 4층</span>
        <span className="ma-map-label ma-map-laptop">노트북 전용석</span>
        {seats.map((space) => {
          const position = MA_SEAT_POSITIONS[seatNumber(space)];
          if (!position) return null;
          return (
            <SeatLink
              key={space.id}
              space={space}
              className={`seat-number-button ma-seat-button ${seatNumber(space) <= 40 ? "ma-laptop-seat" : ""}`}
              style={{ gridColumn: position.column, gridRow: position.row }}
            />
          );
        })}
      </div>
    </div>
  );
}

function LoyolaOneSeatPlan({ seats }) {
  return <div className="loyola-one-seat-plan" aria-label="로욜라 인벤툼 I 좌석 배치"><div className="loyola-one-seat-map">{seats.map((space) => {
    const position = LOYOLA_ONE_SEAT_POSITIONS[seatNumber(space)];
    return position ? <SeatLink key={space.id} space={space} className="seat-number-button loyola-one-seat-button" style={{ gridColumn: position.column, gridRow: position.row }} /> : null;
  })}</div></div>;
}

function LoyolaTwoSeatPlan({ seats }) {
  return <div className="loyola-two-seat-plan" aria-label="로욜라 인벤툼 II 좌석 배치"><div className="loyola-two-seat-map">{seats.map((space) => { const position = LOYOLA_TWO_SEAT_POSITIONS[seatNumber(space)]; return position ? <SeatLink key={space.id} space={space} className="seat-number-button loyola-two-seat-button" style={{ gridColumn: position.column, gridRow: position.row }} /> : null; })}</div></div>;
}

export default function SpacesPage() {
  const { token } = useAuth();
  const [spaces, setSpaces] = useState([]);
  const [selectedType, setSelectedType] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("");
  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedFloor, setSelectedFloor] = useState("");
  const [error, setError] = useState(null);

  function loadSpaces() {
    setError(null);
    api
      .spaces(token)
      .then(setSpaces)
      .catch((e) => setError(explainError(e, "spaces")));
  }

  useEffect(loadSpaces, [token]);

  const types = useMemo(
    () => [...new Set(spaces.map((space) => space.space_type))],
    [spaces]
  );

  const locations = useMemo(() => {
    if (!selectedType) return [];
    const grouped = new Map();
    spaces
      .filter((space) => space.space_type === selectedType)
      .forEach((space) => grouped.set(locationKey(space), space));
    return [...grouped.entries()].map(([key, space]) => ({
      key,
      name: locationName(space),
      totalCount: spaces.filter(
        (item) => item.space_type === selectedType && locationKey(item) === key
      ).length,
      availableCount: spaces.filter(
        (item) => item.space_type === selectedType && locationKey(item) === key && item.is_currently_available
      ).length,
    }));
  }, [selectedType, spaces]);

  const buildings = useMemo(() => {
    if (!selectedType || selectedType === "SEAT") return [];
    const grouped = new Map();
    spaces
      .filter((space) => space.space_type === selectedType)
      .forEach((space) => grouped.set(space.building_name, space));
    return [...grouped.entries()].map(([name, space]) => ({
      name,
      totalCount: spaces.filter(
        (item) => item.space_type === selectedType && item.building_name === name
      ).length,
      availableCount: spaces.filter(
        (item) => item.space_type === selectedType && item.building_name === name && item.is_currently_available
      ).length,
    }));
  }, [selectedType, spaces]);

  const floors = useMemo(() => {
    if (!selectedType || !selectedBuilding || selectedType === "SEAT") return [];
    const grouped = new Map();
    spaces
      .filter(
        (space) => space.space_type === selectedType && space.building_name === selectedBuilding
      )
      .forEach((space) => grouped.set(space.location_detail, space));
    return [...grouped.entries()].map(([name, space]) => ({
      name,
      totalCount: spaces.filter(
        (item) =>
          item.space_type === selectedType &&
          item.building_name === selectedBuilding &&
          item.location_detail === name
      ).length,
      availableCount: spaces.filter(
        (item) =>
          item.space_type === selectedType &&
          item.building_name === selectedBuilding &&
          item.location_detail === name &&
          item.is_currently_available
      ).length,
    }));
  }, [selectedBuilding, selectedType, spaces]);

  const selectedSpaces = useMemo(
    () =>
      spaces.filter((space) => {
        if (space.space_type !== selectedType) return false;
        if (selectedType === "SEAT") return locationKey(space) === selectedLocation;
        return space.building_name === selectedBuilding && space.location_detail === selectedFloor;
      }),
    [selectedBuilding, selectedFloor, selectedLocation, selectedType, spaces]
  );

  const orderedSeats = useMemo(
    () => [...selectedSpaces].sort((left, right) => seatNumber(left) - seatNumber(right)),
    [selectedSpaces]
  );
  const readingRoomKey = selectedSpaces[0] ? locationKey(selectedSpaces[0]) : "";
  const layoutSections = useMemo(
    () => seatSections(orderedSeats, readingRoomKey),
    [orderedSeats, readingRoomKey]
  );

  function selectType(type) {
    setSelectedType(type);
    setSelectedLocation("");
    setSelectedBuilding("");
    setSelectedFloor("");
  }

  return (
    <div>
      <div className="hero">
        <h1>공간 예약</h1>
      </div>

      <Notice notice={error} onRetry={loadSpaces} onDismiss={() => setError(null)} />

      {spaces.length > 0 && (
        <>
          <section className="space-picker-section">
            <h2>1. 공간 유형 선택</h2>
            <div className="space-type-list">
              {types.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`space-type-button ${selectedType === type ? "is-selected" : ""}`}
                  onClick={() => selectType(type)}
                >
                  {SPACE_TYPE_LABELS[type] || type}
                </button>
              ))}
            </div>
          </section>

          {selectedType === "SEAT" && (
            <section className="space-picker-section">
              <h2>2. 열람실 선택</h2>
              <div className="location-grid">
                {locations.map((location) => (
                  <button
                    key={location.key}
                    type="button"
                    className={`location-button ${selectedLocation === location.key ? "is-selected" : ""}`}
                    onClick={() => setSelectedLocation(location.key)}
                  >
                    <strong>{location.name}</strong>
                    <span>{`현재 ${location.availableCount}/${location.totalCount}석`}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {selectedType && selectedType !== "SEAT" && (
            <section className="space-picker-section">
              <h2>2. 건물 선택</h2>
              <div className="location-grid">
                {buildings.map((building) => (
                  <button
                    key={building.name}
                    type="button"
                    className={`location-button ${selectedBuilding === building.name ? "is-selected" : ""}`}
                    onClick={() => {
                      setSelectedBuilding(building.name);
                      setSelectedFloor("");
                    }}
                  >
                    <strong>{building.name}</strong>
                    <span>{`${building.totalCount}개`}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {selectedType && selectedType !== "SEAT" && selectedBuilding && (
            <section className="space-picker-section">
              <h2>3. 층 선택</h2>
              <div className="location-grid">
                {floors.map((floor) => (
                  <button
                    key={floor.name}
                    type="button"
                    className={`location-button ${selectedFloor === floor.name ? "is-selected" : ""}`}
                    onClick={() => setSelectedFloor(floor.name)}
                  >
                    <strong>{floor.name}</strong>
                    <span>{`${floor.totalCount}개`}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {selectedLocation && selectedType === "SEAT" && (
            <section className="space-picker-section">
              <h2>3. 좌석 번호 선택</h2>
              <p className="muted picker-description">좌석 배치에서 번호를 선택한 뒤 예약 시간을 정하세요.</p>
              <div className="seat-plan" aria-label={`${locationName(selectedSpaces[0])} 좌석 배치`}>
                <div className="seat-plan-title">{locationName(selectedSpaces[0])}</div>
                {readingRoomKey === "PA관|열람실" ? (
                  <PaSeatPlan seats={orderedSeats} />
                ) : readingRoomKey === "K관|열람실" ? (
                  <KSeatPlan seats={orderedSeats} />
                ) : readingRoomKey === "J관|일반열람실" ? (
                  <JGeneralSeatPlan seats={orderedSeats} />
                ) : readingRoomKey === "J관|노트북전용실" ? (
                  <JLaptopSeatPlan seats={orderedSeats} />
                ) : readingRoomKey === "MA관|열람실" ? (
                  <MaSeatPlan seats={orderedSeats} />
                ) : readingRoomKey === "로욜라|인벤툼 I" ? (
                  <LoyolaOneSeatPlan seats={orderedSeats} />
                ) : readingRoomKey === "로욜라|인벤툼 II" ? (
                  <LoyolaTwoSeatPlan seats={orderedSeats} />
                ) : (
                  <div className="seat-plan-layout">
                    {layoutSections.map((section, index) => (
                      <div
                        key={index}
                        className="seat-block"
                        style={{ gridTemplateColumns: `repeat(${section.columnCount}, minmax(34px, 1fr))` }}
                      >
                        {section.seats.map((space) => (
                          <SeatLink key={space.id} space={space} />
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {selectedType !== "SEAT" && selectedBuilding && selectedFloor && (
            <section className="space-picker-section">
              <h2>4. 공간 선택</h2>
              <div className="space-grid">
                {selectedSpaces.map((space) => (
                  <Link
                    key={space.id}
                    to={`/spaces/${space.id}`}
                    className="card card-hover space-card"
                    style={{ color: "inherit" }}
                  >
                    <h3 style={{ margin: "0 0 0.4rem", fontSize: "1.2rem" }}>{space.space_label}</h3>
                    <div className="meta">
                      <span className="chip gold">
                        <PeopleIcon />
                        {space.capacity}명
                      </span>
                      <span className="chip">
                        <ClockIcon />
                        {space.open_time?.slice(0, 5)}–{space.close_time?.slice(0, 5)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {spaces.length === 0 && !error && <p className="muted">등록된 공간이 없습니다.</p>}
    </div>
  );
}
