import { Card, Form, Input, Button, Typography, Row, Col, message, Popover, Radio, Tooltip } from "antd";
import { EyeInvisibleOutlined, EyeTwoTone, SettingOutlined } from "@ant-design/icons";
import { DangNhap } from "../../apis/auth";
import { loginUser } from "../../apis/apiUser";

import "./loginAntd.css";
import { useState, useRef } from "react";

const { Text } = Typography;

// Chế độ đăng nhập (lưu ở máy để lần sau dùng lại)
const KEY_CHE_DO = "che_do_dang_nhap";
const CHE_DO = {
  ca_hai: {
    label: "Cả 2 (Hệ thống chính + DAT)",
    mo_ta: "Bắt buộc đăng nhập được cả DAT mới vào",
  },
  chinh: {
    label: "Chỉ hệ thống chính (bỏ qua DAT)",
    mo_ta: "Không đăng nhập DAT; các màn lấy dữ liệu DAT sẽ không có dữ liệu",
  },
};
const docCheDo = () => {
  const v = localStorage.getItem(KEY_CHE_DO);
  return CHE_DO[v] ? v : "ca_hai";
};

export default function LoginAntd() {
  const [isLoading, setIsLoading] = useState(false);
  const isSubmittingRef = useRef(false);
  const [cheDo, setCheDo] = useState(docCheDo);

  const doiCheDo = (v) => {
    setCheDo(v);
    localStorage.setItem(KEY_CHE_DO, v);
  };

  const onSubmit = async (values) => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    const { username, password } = values;
    setIsLoading(true);

    try {
      // 1. Đăng nhập hệ thống chính (loginUser)
      const resNew = await loginUser({
        username: username,
        password: password,
      });

      if (resNew?.data?.token) {
        // 2. Đăng nhập ngầm hệ thống DAT bằng tài khoản từ .env (Thử lại tối đa 5 lần)
        //    Chế độ "Chỉ hệ thống chính" thì bỏ qua bước này
        const boQuaDat = cheDo === "chinh";
        let resOld = null;
        for (let i = 0; !boQuaDat && i < 5; i++) {
          try {
            resOld = await DangNhap({
              Username: import.meta.env.VITE_PUBLIC_CHECK_USERNAME,
              Password: import.meta.env.VITE_PUBLIC_CHECK_PASSWORD,
            });
            if (resOld?.data?.ID !== 0 && resOld?.data?.Token) {
              break;
            }
          } catch (err) {
            console.error(`Attempt ${i + 1} to login old system failed:`, err);
          }
          if (i < 4) {
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
        }

        const userToken = resNew.data.token;
        const name = resNew.data.user?.ho_ten;
        const role_id = resNew.data.user?.role_id;
        const username = resNew.data.user?.username;

        sessionStorage.setItem("userToken", userToken);
        if (name) sessionStorage.setItem("name", name);
        if (username) sessionStorage.setItem("username", username);
        if (role_id !== undefined && role_id !== null) {
          sessionStorage.setItem("role_id", String(role_id));
        }
        const permissions = resNew?.data?.user?.permissions;
        sessionStorage.setItem("permissions", JSON.stringify(permissions || []));

        if (boQuaDat) {
          sessionStorage.removeItem("token");
          setIsLoading(false);
          message.success("Đăng nhập thành công (không đăng nhập DAT)");
          window.location.href = "/";
        } else if (resOld?.data?.ID !== 0 && resOld?.data?.Token) {
          sessionStorage.setItem("token", resOld?.data?.Token);
          setIsLoading(false);
          message.success("Đăng nhập thành công");
          window.location.href = "/";
        } else {
          // Chưa vào được: xoá phiên hệ thống chính vừa lưu để không vào dở dang
          sessionStorage.removeItem("userToken");
          message.error({
            content: `Đăng nhập hệ thống DAT thất bại. Có thể bấm biểu tượng cài đặt ⚙ để chọn "Chỉ hệ thống chính" rồi đăng nhập lại.`,
            className: "!text-red-500",
            duration: 6,
          });
          setIsLoading(false);
        }
      } else {
        message.error({
          content: resNew?.message || "Hệ thống mới từ chối đăng nhập",
          className: "!text-red-500",
        });
        setIsLoading(false);
      }
    } catch (error) {
      console.error("Login error:", error);
      message.error("Có lỗi xảy ra khi kết nối đến máy chủ");
      setIsLoading(false);
    } finally {
      isSubmittingRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-300 to-blue-50 flex items-start justify-center py-20">
      <div className="w-full max-w-md px-4">
        <Card className="rounded-lg shadow-lg p-8 bg-white/90">
          <div className="flex justify-end -mt-4 -mr-4">
            <Popover
              trigger="click"
              placement="bottomRight"
              title="Cài đặt đăng nhập"
              content={
                <Radio.Group
                  value={cheDo}
                  onChange={(e) => doiCheDo(e.target.value)}
                  className="!flex !flex-col gap-2"
                >
                  {Object.entries(CHE_DO).map(([k, v]) => (
                    <Radio key={k} value={k}>
                      <div className="font-medium">{v.label}</div>
                      <div className="text-xs text-gray-500">{v.mo_ta}</div>
                    </Radio>
                  ))}
                </Radio.Group>
              }
            >
              <Tooltip title="Cài đặt đăng nhập">
                <Button type="text" shape="circle" icon={<SettingOutlined />} aria-label="Cài đặt đăng nhập" />
              </Tooltip>
            </Popover>
          </div>
          <Row gutter={24} className="mb-8">
            <Col span={24} justify="center" align="middle">
              <Text type="secondary" className="!text-lg font-semibold">
                Đăng nhập vào tài khoản của bạn
              </Text>
            </Col>
          </Row>

          <Form
            name="login"
            layout="vertical"
            className="mt-6"
            onFinish={onSubmit}
          >
            <Form.Item
              name="username"
              label="Tên đăng nhập"
              rules={[
                { required: true, message: "Vui lòng nhập tên đăng nhập" },
              ]}
            >
              <Input
                aria-label="Tên đăng nhập"
                size="large"
                placeholder="Nhập..."
              />
            </Form.Item>

            <Form.Item
              name="password"
              label="Mật khẩu"
              rules={[{ required: true, message: "Vui lòng nhập mật khẩu" }]}
            >
              <Input.Password
                size="large"
                placeholder="Nhập..."
                iconRender={(visible) =>
                  visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />
                }
              />
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                size="large"
                className="w-full bg-gradient-to-r from-blue-700 to-blue-600"
                loading={isLoading}
              >
                Đăng nhập
              </Button>
              <div className={`mt-2 text-center text-xs ${cheDo === "chinh" ? "text-orange-600" : "text-gray-500"}`}>
                Chế độ: {CHE_DO[cheDo].label}
              </div>
            </Form.Item>
          </Form>

          <div className="mt-4">
            <a href="#" className="text-blue-600">
              Quên mật khẩu?
            </a>
          </div>
        </Card>
      </div>
    </div>
  );
}
