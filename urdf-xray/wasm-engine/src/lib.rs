use nalgebra::{Isometry3, Translation3, UnitQuaternion, Vector3};
use urdf_rs;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn get_joint_names(xml_string: &str) -> String {
    // Attempt to parse the XML string into a Robot struct
    match urdf_rs::read_from_string(xml_string) {
        Ok(robot) => {
            // Loop through all joints and extract their names
            let joint_names: Vec<String> = robot.joints.iter().map(|j| j.name.clone()).collect();

            if joint_names.is_empty() {
                "No joints found in this URDF.".to_string()
            } else {
                joint_names.join(", ")
            }
        }
        Err(_) => "Error: Invalid URDF syntax.".to_string(),
    }
}

#[wasm_bindgen]
pub fn compute_fk_points(angles: &[f64]) -> Vec<f64> {
    let theta1 = angles.get(0).copied().unwrap_or(0.0);
    let theta2 = angles.get(1).copied().unwrap_or(0.0);

    let l1 = 1.0;
    let l2 = 1.0;

    // Joint 1 (Base to Elbow)

    let rot1 = UnitQuaternion::from_axis_angle(&Vector3::z_axis(), theta1);
    let t1 = Isometry3::from_parts(Translation3::new(0.0, 0.0, 0.0), rot1);

    // FIRST: calculate the full Isometry (rotation + translation)
    let elbow_iso = t1 * Translation3::new(l1, 0.0, 0.0);

    // SECOND: extract just the 3D translation vector so we can read .x, .y, .z
    let elbow_pos = elbow_iso.translation.vector;

    // Joint 2 (Elbow to End-Effector)
    let rot2 = UnitQuaternion::from_axis_angle(&Vector3::z_axis(), theta2);
    let t2 = Isometry3::from_parts(Translation3::new(l1, 0.0, 0.0), rot2);
    let ee_trans = Translation3::new(l2, 0.0, 0.0);

    let t_final = t1 * t2 * Isometry3::from_parts(ee_trans, UnitQuaternion::identity());
    let ee_pos = t_final.translation.vector;

    // Return [Base X,Y,Z, Elbow X,Y,Z, End-Effector X,Y,Z]
    vec![
        0.0,
        0.0,
        0.0,
        elbow_pos.x,
        elbow_pos.y,
        elbow_pos.z,
        ee_pos.x,
        ee_pos.y,
        ee_pos.z,
    ]
}
