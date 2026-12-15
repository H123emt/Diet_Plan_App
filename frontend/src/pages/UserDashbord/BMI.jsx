import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchUserProfile } from "../../redux/userProfileSlice";
import ReactSpeedometer from "react-d3-speedometer";

function BMI() {
  const dispatch = useDispatch();

  const { data: userInfo } = useSelector((state) => state.profile);

  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");

  const [bmi, setBmi] = useState(null);
  const [category, setCategory] = useState("");

  const [profileBmi, setProfileBmi] = useState(null);
  const [profileCategory, setProfileCategory] = useState("");

  useEffect(() => {
    dispatch(fetchUserProfile());
  }, [dispatch]);

  useEffect(() => {
    if (userInfo?.height && userInfo?.weight) {
      const heightInMeters = userInfo.height / 100;
      const result = (
        userInfo.weight /
        (heightInMeters * heightInMeters)
      ).toFixed(1);

      if (result < 18.5) setProfileCategory("Underweight");
      else if (result >= 18.5 && result <= 24.9)
        setProfileCategory("Normal weight");
      else if (result >= 25 && result <= 29.9) setProfileCategory("Overweight");
      else setProfileCategory("Obesity");

      setProfileBmi(parseFloat(result));
    }
  }, [userInfo]);

  const calculateBMI = () => {
    if (!weight || !height) return;

    const heightInMeters = height / 100;
    const result = (weight / (heightInMeters * heightInMeters)).toFixed(1);
    setBmi(parseFloat(result));

    if (result < 18.5) setCategory("Underweight");
    else if (result >= 18.5 && result <= 24.9) setCategory("Normal weight");
    else if (result >= 25 && result <= 29.9) setCategory("Overweight");
    else setCategory("Obesity");
  };

  return (
    <div className="max-w-5xl mx-auto p-2 md:p-4">
      <h1 className="text-2xl font-bold text-[#cc2405] mb-3">
        Your BMI Information{" "}
      </h1>

      {userInfo && (
        <div className="flex flex-col md:flex-row items-stretch gap-4 mb-5">
          <div className="bg-white shadow-md h-56 rounded-xl p-4 border border-gray-200 flex-1 flex flex-col justify-center">
            <div className="text-center">
              <h2 className="text-lg font-semibold text-[#cc2405] mb-2">
                Your Current Health Info
              </h2>

              <p className="text-gray-700 text-base">
                <strong>Height:</strong> {userInfo.height || "-"} cm
              </p>
              <p className="text-gray-700 text-base">
                <strong>Weight:</strong> {userInfo.weight || "-"} kg
              </p>

              {profileBmi && (
                <p className="text-gray-800 text-base mt-1.5">
                  <strong>BMI:</strong> {profileBmi} ({profileCategory})
                </p>
              )}
            </div>
          </div>

          {profileBmi && (
            <div className="flex justify-center h-56 md:w-80 items-center bg-white shadow-md rounded-xl border border-gray-200">
              <ReactSpeedometer
                value={Number(profileBmi)}
                minValue={0}
                maxValue={40}
                segments={4}
                customSegmentStops={[0, 18.5, 24.9, 29.9, 40]}
                segmentColors={["#87CEEB", "#3CB371", "#FFD700", "#FF4500"]}
                customSegmentLabels={[
                  { text: "Underweight", position: "INSIDE", fontSize: "9px" },
                  { text: "Normal", position: "INSIDE", fontSize: "9px" },
                  { text: "Overweight", position: "INSIDE", fontSize: "9px" },
                  { text: "Obesity", position: "INSIDE", fontSize: "9px" },
                ]}
                needleColor="#cc2405"
                needleTransitionDuration={4500}
                needleTransition="easeElastic"
                height={175}
                width={270}
              />
            </div>
          )}
        </div>
      )}

      <h1 className="text-2xl font-bold text-[#cc2405] mb-3">
        BMI Calculator{" "}
      </h1>
      <div className="flex flex-col md:flex-row items-stretch gap-4">
        <div className="bg-white shadow-lg rounded-xl p-4 space-y-3 flex-1 flex flex-col justify-center">

           <div>
            <label className="text-sm font-medium text-gray-700">
              Height (cm)
            </label>
            <input
              type="number"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="w-full mt-1 border border-gray-300 p-2 rounded-lg focus:ring-2 focus:ring-[#cc2405] outline-none text-sm"
              placeholder="Enter height"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">
              Weight (kg)
            </label>
            <input
              type="number"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-full mt-1 border border-gray-300 p-2 rounded-lg focus:ring-2 focus:ring-[#cc2405] outline-none text-sm"
              placeholder="Enter weight"
            />
          </div>

         
          <button
            onClick={calculateBMI}
            className="w-full bg-[#cc2405] text-white py-2.5 rounded-lg font-semibold hover:bg-[#a31d04] transition-all duration-200 text-sm"
          >
            Calculate BMI
          </button>

          {bmi && (
            <p className="text-base font-bold text-[#cc2405] text-center">
              BMI: {bmi} ({category})
            </p>
          )}
        </div>

        <div className="flex justify-center md:w-80 h-56 items-center bg-white shadow-md rounded-xl border border-gray-200">
          <ReactSpeedometer
            value={Number(bmi)}
            minValue={0}
            maxValue={40}
            segments={4}
             customSegmentStops={[0, 18.5, 24.9, 29.9, 40]}
            segmentColors={["#87CEEB", "#3CB371", "#FFD700", "#FF4500"]}
            customSegmentLabels={[
              { text: "Underweight", position: "INSIDE", fontSize: "9px" },
              { text: "Normal", position: "INSIDE", fontSize: "9px" },
              { text: "Overweight", position: "INSIDE", fontSize: "9px" },
              { text: "Obesity", position: "INSIDE", fontSize: "9px" },
            ]}
            needleColor="#cc2405"
            needleTransitionDuration={4500}
            needleTransition="easeElastic"
            height={175}
            width={270}
          />
        </div>
      </div>
    </div>
  );
}

export default BMI;
